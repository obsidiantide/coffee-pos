from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from authentication.models import User
from .models import Category, Expense, Order, Product, Shift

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


def rows(response):
    data = response.json()
    return data['results'] if isinstance(data, dict) and 'results' in data else data


def sell(client, product, quantity, payment_type):
    client.post(
        '/api/orders/',
        {
            'payment_type': payment_type,
            'items': [{'product': product.id, 'quantity': quantity, 'size': 'M'}],
        },
        format='json',
    )
    order = Order.objects.order_by('id').last()
    client.post(f'/api/orders/{order.id}/complete/')
    return order


def test_shifts_and_expenses_require_authentication():
    assert client_for().get('/api/shifts/').status_code == 401
    assert client_for().get('/api/expenses/').status_code == 401


def test_open_shift_belongs_to_requesting_user(barista):
    response = client_for(barista).post('/api/shifts/', {'opening_cash': '20.00'}, format='json')

    assert response.status_code == 201
    shift = Shift.objects.get()
    assert shift.user == barista
    assert shift.is_active
    assert shift.opening_cash == Decimal('20.00')


def test_cannot_open_second_shift_while_one_is_active(barista):
    client = client_for(barista)
    client.post('/api/shifts/', {'opening_cash': '10.00'}, format='json')

    response = client.post('/api/shifts/', {'opening_cash': '10.00'}, format='json')

    assert response.status_code == 400
    assert Shift.objects.count() == 1


def test_active_endpoint_returns_404_without_shift_then_the_open_shift(barista):
    client = client_for(barista)
    assert client.get('/api/shifts/active/').status_code == 404

    client.post('/api/shifts/', {'opening_cash': '5.00'}, format='json')
    response = client.get('/api/shifts/active/')

    assert response.status_code == 200
    assert response.json()['id'] == Shift.objects.get().id


def test_close_shift_stores_cash_and_deactivates(barista):
    client = client_for(barista)
    client.post('/api/shifts/', {'opening_cash': '10.00'}, format='json')
    shift = Shift.objects.get()

    response = client.post(
        f'/api/shifts/{shift.id}/close/',
        {'closing_cash': '40.00', 'depot_amount': '5.00'},
        format='json',
    )

    assert response.status_code == 200
    shift.refresh_from_db()
    assert not shift.is_active
    assert shift.closed_at is not None
    assert shift.closing_cash == Decimal('40.00')
    assert shift.depot_amount == Decimal('5.00')


def test_closing_a_closed_shift_is_rejected(barista):
    client = client_for(barista)
    client.post('/api/shifts/', {'opening_cash': '10.00'}, format='json')
    shift = Shift.objects.get()
    client.post(f'/api/shifts/{shift.id}/close/', {'closing_cash': '10.00'}, format='json')

    response = client.post(f'/api/shifts/{shift.id}/close/', {'closing_cash': '99.00'}, format='json')

    assert response.status_code == 400
    shift.refresh_from_db()
    assert shift.closing_cash == Decimal('10.00')


def test_next_shift_opens_with_previous_closing_cash(barista):
    client = client_for(barista)
    client.post('/api/shifts/', {'opening_cash': '10.00'}, format='json')
    first = Shift.objects.get()
    client.post(f'/api/shifts/{first.id}/close/', {'closing_cash': '55.50'}, format='json')

    client.post('/api/shifts/', {'opening_cash': '1.00'}, format='json')

    second = Shift.objects.get(is_active=True)
    assert second.opening_cash == Decimal('55.50')


def test_shift_visibility_and_closing_rights(barista, other_barista, admin):
    client_for(barista).post('/api/shifts/', {'opening_cash': '10.00'}, format='json')
    shift = Shift.objects.get()

    assert rows(client_for(other_barista).get('/api/shifts/')) == []
    assert len(rows(client_for(admin).get('/api/shifts/'))) == 1
    # A foreign shift is hidden from a barista's queryset.
    assert client_for(other_barista).post(f'/api/shifts/{shift.id}/close/').status_code == 404
    assert client_for(admin).post(
        f'/api/shifts/{shift.id}/close/', {'closing_cash': '10.00'}, format='json'
    ).status_code == 200


def test_expense_is_attached_to_active_shift_and_user(barista, latte):
    client = client_for(barista)
    client.post('/api/shifts/', {'opening_cash': '10.00'}, format='json')

    response = client.post(
        '/api/expenses/', {'description': 'Milk', 'amount': '7.50'}, format='json'
    )

    assert response.status_code == 201
    expense = Expense.objects.get()
    assert expense.user == barista
    assert expense.shift == Shift.objects.get()
    assert expense.amount == Decimal('7.50')


def test_expense_without_active_shift_has_no_shift(barista):
    response = client_for(barista).post(
        '/api/expenses/', {'description': 'Ice', 'amount': '3.00'}, format='json'
    )

    assert response.status_code == 201
    assert Expense.objects.get().shift is None


def test_expense_requires_description_and_amount(barista):
    response = client_for(barista).post('/api/expenses/', {'description': 'Ice'}, format='json')

    assert response.status_code == 400
    assert not Expense.objects.exists()


def test_baristas_see_only_own_expenses_admin_sees_all(barista, other_barista, admin):
    client_for(barista).post('/api/expenses/', {'description': 'Milk', 'amount': '2.00'}, format='json')
    client_for(other_barista).post('/api/expenses/', {'description': 'Ice', 'amount': '3.00'}, format='json')

    assert len(rows(client_for(barista).get('/api/expenses/'))) == 1
    assert len(rows(client_for(admin).get('/api/expenses/'))) == 2


def test_shift_report_splits_cash_and_card_and_subtracts_expenses(barista, latte):
    client = client_for(barista)
    client.post('/api/shifts/', {'opening_cash': '100.00'}, format='json')
    shift = Shift.objects.get()
    sell(client, latte, 2, 'cash')   # 10.00
    sell(client, latte, 1, 'card')   # 5.00
    client.post('/api/expenses/', {'description': 'Milk', 'amount': '4.00'}, format='json')

    response = client.get(f'/api/shifts/{shift.id}/report/')

    assert response.status_code == 200
    report = response.json()
    assert Decimal(str(report['cash_sales'])) == Decimal('10.00')
    assert Decimal(str(report['card_sales'])) == Decimal('5.00')
    assert Decimal(str(report['total_sales'])) == Decimal('15.00')
    assert Decimal(str(report['total_expenses'])) == Decimal('4.00')
    # opening 100 + cash 10 - expenses 4 - depot 0
    assert Decimal(str(report['cash_remaining'])) == Decimal('106.00')


def test_shift_report_is_forbidden_for_other_baristas(barista, other_barista):
    client_for(barista).post('/api/shifts/', {'opening_cash': '10.00'}, format='json')
    shift = Shift.objects.get()

    assert client_for(other_barista).get(f'/api/shifts/{shift.id}/report/').status_code == 404
