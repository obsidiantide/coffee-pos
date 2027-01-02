from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from authentication.models import User
from .models import Category, Order, Product

pytestmark = pytest.mark.django_db


@pytest.fixture
def barista():
    return User.objects.create_user(username='barista', password='pw', role='barista')


@pytest.fixture
def other_barista():
    return User.objects.create_user(username='barista2', password='pw', role='barista')


@pytest.fixture
def admin():
    return User.objects.create_user(
        username='boss', password='pw', role='admin', is_staff=True
    )


@pytest.fixture
def latte():
    category = Category.objects.create(name='Coffee')
    return Product.objects.create(name='Latte', price=Decimal('5.00'), category=category)


def client_for(user=None):
    client = APIClient()
    if user is not None:
        client.force_authenticate(user=user)
    return client


def order_payload(product, quantity=2):
    return {
        'payment_type': 'cash',
        'items': [{'product': product.id, 'quantity': quantity, 'size': 'M'}],
    }


def test_orders_require_authentication():
    assert client_for().get('/api/orders/').status_code == 401


def test_barista_creates_order_owned_by_self_with_calculated_total(barista, latte):
    response = client_for(barista).post(
        '/api/orders/', order_payload(latte), format='json'
    )
    assert response.status_code == 201
    order = Order.objects.get()
    assert order.user == barista
    assert order.total_amount == Decimal('10.00')


def test_barista_sees_only_own_orders_admin_sees_all(barista, other_barista, admin, latte):
    client_for(barista).post('/api/orders/', order_payload(latte), format='json')
    client_for(other_barista).post('/api/orders/', order_payload(latte), format='json')

    def count(user):
        data = client_for(user).get('/api/orders/').json()
        return len(data['results'] if isinstance(data, dict) else data)

    assert count(barista) == 1
    assert count(admin) == 2


def test_barista_cannot_delete_order_but_admin_can(barista, admin, latte):
    client_for(barista).post('/api/orders/', order_payload(latte), format='json')
    order = Order.objects.get()

    assert client_for(barista).delete(f'/api/orders/{order.id}/').status_code == 403
    assert client_for(admin).delete(f'/api/orders/{order.id}/').status_code == 204
    assert not Order.objects.exists()


def test_complete_marks_order_completed(barista, latte):
    client = client_for(barista)
    client.post('/api/orders/', order_payload(latte), format='json')
    order = Order.objects.get()

    response = client.post(f'/api/orders/{order.id}/complete/')

    assert response.status_code == 200
    order.refresh_from_db()
    assert order.status == 'completed'


def test_barista_cannot_complete_foreign_order(barista, other_barista, latte):
    client_for(barista).post('/api/orders/', order_payload(latte), format='json')
    order = Order.objects.get()

    response = client_for(other_barista).post(f'/api/orders/{order.id}/complete/')

    # foreign orders are hidden from the barista's queryset
    assert response.status_code == 404


def test_todays_orders_are_scoped_to_barista(barista, other_barista, latte):
    client_for(barista).post('/api/orders/', order_payload(latte), format='json')
    client_for(other_barista).post('/api/orders/', order_payload(latte), format='json')

    data = client_for(barista).get('/api/orders/today/').json()

    assert len(data) == 1


def test_admin_only_reports_reject_baristas(barista, admin):
    for url in ('/api/reports/sales/', '/api/dashboard/stats/'):
        assert client_for(barista).get(url).status_code == 403
        assert client_for(admin).get(url).status_code == 200


def test_sales_report_counts_only_completed_orders(admin, barista, latte):
    client = client_for(barista)
    client.post('/api/orders/', order_payload(latte, quantity=1), format='json')
    client.post('/api/orders/', order_payload(latte, quantity=3), format='json')
    done = Order.objects.order_by('id').last()
    client.post(f'/api/orders/{done.id}/complete/')

    summary = client_for(admin).get('/api/reports/sales/').json()['summary']

    assert summary['total_orders'] == 1
    assert Decimal(str(summary['total_sales'])) == Decimal('15.00')


def test_product_api_exposes_stock_and_low_stock_flag(barista):
    category = Category.objects.create(name='Pastry')
    Product.objects.create(
        name='Croissant', price=Decimal('3.00'), category=category,
        stock_quantity=2, low_stock_threshold=5,
    )
    Product.objects.create(
        name='Muffin', price=Decimal('3.50'), category=category, stock_quantity=20,
    )
    Product.objects.create(name='Tea', price=Decimal('2.00'), category=category)

    response = client_for(barista).get('/api/products/')
    assert response.status_code == 200
    rows = response.data['results'] if isinstance(response.data, dict) else response.data
    by_name = {row['name']: row for row in rows}
    assert by_name['Croissant']['is_low_stock'] is True
    assert by_name['Croissant']['stock_quantity'] == 2
    assert by_name['Muffin']['is_low_stock'] is False
    assert by_name['Tea']['stock_quantity'] is None
    assert by_name['Tea']['is_low_stock'] is False


def test_order_decrements_tracked_product_stock(barista):
    category = Category.objects.create(name='Bakery')
    croissant = Product.objects.create(
        name='Croissant', price=Decimal('3.00'), category=category, stock_quantity=10
    )
    tea = Product.objects.create(name='Tea', price=Decimal('2.00'), category=category)
    payload = {
        'payment_type': 'cash',
        'items': [
            {'product': croissant.id, 'quantity': 2, 'size': 'M'},
            {'product': croissant.id, 'quantity': 3, 'size': 'M'},
            {'product': tea.id, 'quantity': 4, 'size': 'M'},
        ],
    }
    response = client_for(barista).post('/api/orders/', payload, format='json')
    assert response.status_code == 201
    croissant.refresh_from_db()
    tea.refresh_from_db()
    assert croissant.stock_quantity == 5
    assert tea.stock_quantity is None


def test_order_exceeding_stock_is_rejected_and_changes_nothing(barista):
    category = Category.objects.create(name='Bakery')
    croissant = Product.objects.create(
        name='Croissant', price=Decimal('3.00'), category=category, stock_quantity=2
    )
    response = client_for(barista).post(
        '/api/orders/', order_payload(croissant, quantity=3), format='json'
    )
    assert response.status_code == 400
    assert 'Croissant' in str(response.json())
    croissant.refresh_from_db()
    assert croissant.stock_quantity == 2
    assert Order.objects.count() == 0


def _order_with_stock(barista, stock=10, quantity=4):
    category = Category.objects.create(name='Bakery')
    croissant = Product.objects.create(
        name='Croissant', price=Decimal('3.00'), category=category, stock_quantity=stock
    )
    response = client_for(barista).post(
        '/api/orders/', order_payload(croissant, quantity=quantity), format='json'
    )
    assert response.status_code == 201
    return croissant, Order.objects.get().id


def test_cancelling_order_restores_tracked_stock(barista, admin):
    croissant, order_id = _order_with_stock(barista)
    croissant.refresh_from_db()
    assert croissant.stock_quantity == 6

    response = client_for(admin).patch(
        f'/api/orders/{order_id}/', {'status': 'cancelled'}, format='json'
    )
    assert response.status_code == 200
    croissant.refresh_from_db()
    assert croissant.stock_quantity == 10


def test_cancelling_twice_restores_stock_only_once(barista, admin):
    croissant, order_id = _order_with_stock(barista)
    admin_client = client_for(admin)
    for _ in range(2):
        admin_client.patch(f'/api/orders/{order_id}/', {'status': 'cancelled'}, format='json')
    croissant.refresh_from_db()
    assert croissant.stock_quantity == 10


def test_other_status_changes_do_not_touch_stock(barista, admin):
    croissant, order_id = _order_with_stock(barista)
    client_for(admin).patch(f'/api/orders/{order_id}/', {'status': 'ready'}, format='json')
    croissant.refresh_from_db()
    assert croissant.stock_quantity == 6
