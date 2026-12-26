from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from authentication.models import User
from .models import Category, Extra, Order, OrderItem, OrderItemExtra, Product

pytestmark = pytest.mark.django_db


@pytest.fixture
def barista():
    return User.objects.create_user(username='barista', password='pw')


@pytest.fixture
def latte():
    category = Category.objects.create(name='Coffee')
    return Product.objects.create(
        name='Latte',
        price=Decimal('5.00'),
        price_small=Decimal('4.00'),
        price_large=Decimal('6.50'),
        category=category,
    )


def test_get_price_for_size_uses_size_specific_prices(latte):
    assert latte.get_price_for_size('S') == Decimal('4.00')
    assert latte.get_price_for_size('M') == Decimal('5.00')
    assert latte.get_price_for_size('L') == Decimal('6.50')


def test_get_price_for_size_falls_back_to_base_price():
    category = Category.objects.create(name='Tea')
    tea = Product.objects.create(name='Tea', price=Decimal('2.00'), category=category)
    assert tea.get_price_for_size('S') == Decimal('2.00')
    assert tea.get_price_for_size('L') == Decimal('2.00')


def test_order_item_snapshots_price_at_creation(barista, latte):
    order = Order.objects.create(user=barista)
    item = OrderItem.objects.create(order=order, product=latte, quantity=1, size='L')
    latte.price_large = Decimal('9.00')
    latte.save()
    item.refresh_from_db()
    assert item.price_at_time == Decimal('6.50')


def test_calculate_total_includes_items_and_extras(barista, latte):
    syrup = Extra.objects.create(name='Syrup', price=Decimal('0.50'))
    order = Order.objects.create(user=barista)
    item = OrderItem.objects.create(order=order, product=latte, quantity=2, size='M')
    OrderItemExtra.objects.create(order_item=item, extra=syrup, quantity=3)
    assert order.calculate_total() == Decimal('11.50')
    order.refresh_from_db()
    assert order.total_amount == Decimal('11.50')


def test_new_order_has_no_preparation_data(barista):
    order = Order.objects.create(user=barista)
    assert order.status == 'pending'
    assert order.preparation_started_at is None
    assert order.get_preparation_time() is None


def test_start_preparation_sets_status_and_timestamp(barista):
    order = Order.objects.create(user=barista)
    order.start_preparation()
    order.refresh_from_db()
    assert order.status == 'preparing'
    assert order.preparation_started_at is not None
    assert order.get_preparation_time() is None


def test_mark_ready_computes_preparation_time(barista):
    order = Order.objects.create(user=barista)
    order.start_preparation()
    order.preparation_started_at = timezone.now() - timedelta(minutes=4)
    order.save(update_fields=['preparation_started_at'])
    order.mark_ready()
    order.refresh_from_db()
    assert order.status == 'ready'
    assert order.get_preparation_time() >= timedelta(minutes=4)
    assert order.get_preparation_time() < timedelta(minutes=5)


@pytest.mark.parametrize(
    'quantity, threshold, expected',
    [
        (None, 5, False),  # not tracked
        (6, 5, False),
        (5, 5, True),  # at the threshold counts as low
        (0, 5, True),
        (0, 0, True),
    ],
)
def test_product_is_low_stock(quantity, threshold, expected):
    category = Category.objects.create(name='Pastry')
    product = Product.objects.create(
        name='Croissant',
        price=Decimal('3.00'),
        category=category,
        stock_quantity=quantity,
        low_stock_threshold=threshold,
    )
    assert product.is_low_stock is expected
