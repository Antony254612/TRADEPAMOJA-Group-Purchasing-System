
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import api from '../services/api';
import Brand from '../components/Brand';
import './MyOrders.css';

function formatPrice(value) {
    return `KES ${Number(value || 0).toLocaleString('en-KE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function formatDate(value) {
    if (!value) return 'Not available';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return 'Not available';

    return date.toLocaleString('en-KE', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function getStatusClass(status) {
    return String(status || 'UNKNOWN')
        .toLowerCase()
        .replaceAll('_', '-');
}

function MyOrders() {
    const [allocations, setAllocations] = useState([]);
    const [payments, setPayments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [paymentError, setPaymentError] = useState('');

    const [paymentAmounts, setPaymentAmounts] = useState({});
    const [phoneNumbers, setPhoneNumbers] = useState({});
    const [paymentMessages, setPaymentMessages] = useState({});
    const [initiatingAllocation, setInitiatingAllocation] = useState(null);
    const [refreshing, setRefreshing] = useState(false);

    const loadOrdersAndPayments = useCallback(async (showLoader = false) => {
        try {
            if (showLoader) setRefreshing(true);

            setError('');
            setPaymentError('');

            const allocationResponse = await api.get('my-allocations/');
            const allocationData = allocationResponse.data;

            const allocationList = Array.isArray(allocationData)
                ? allocationData
                : allocationData.results || [];

            setAllocations(allocationList);

            try {
                const paymentResponse = await api.get('payments/my-payments/');
                const paymentData = paymentResponse.data;

                setPayments(
                    Array.isArray(paymentData)
                        ? paymentData
                        : paymentData.results || []
                );
            } catch (paymentErr) {
                console.error('Failed to load payment history:', paymentErr);

                setPaymentError(
                    'Payment history could not be loaded. Your order details are still available.'
                );
            }
        } catch (err) {
            console.error('Failed to load orders:', err);

            setError(
                err.response?.data?.detail ||
                'Unable to load your orders. Please try again.'
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadOrdersAndPayments();
    }, [loadOrdersAndPayments]);

    const paymentSummary = useMemo(() => {
        const summary = {};

        payments.forEach((payment) => {
            if (payment.allocation_id == null) return;

            const allocationId = payment.allocation_id;

            if (!summary[allocationId]) {
                summary[allocationId] = {
                    paid: 0,
                    pending: 0,
                    records: [],
                };
            }

            const amount = Number(payment.amount || 0);

            if (payment.status === 'COMPLETED') {
                summary[allocationId].paid += amount;
            } else if (payment.status === 'PENDING') {
                summary[allocationId].pending += amount;
            }

            summary[allocationId].records.push(payment);
        });

        return summary;
    }, [payments]);

    const totalDue = allocations.reduce(
        (total, allocation) =>
            total + Number(allocation.total_amount_due || 0),
        0
    );

    const totalPaid = allocations.reduce(
        (total, allocation) =>
            total + (paymentSummary[allocation.id]?.paid || 0),
        0
    );

    const totalPending = allocations.reduce(
        (total, allocation) =>
            total + (paymentSummary[allocation.id]?.pending || 0),
        0
    );

    const totalBalance = Math.max(0, totalDue - totalPaid);

    const handleAmountChange = (allocationId, value) => {
        setPaymentAmounts((previous) => ({
            ...previous,
            [allocationId]: value,
        }));
    };

    const handlePhoneChange = (allocationId, value) => {
        setPhoneNumbers((previous) => ({
            ...previous,
            [allocationId]: value,
        }));
    };

    const handleInitiatePayment = async (
        allocation,
        availableBalance,
        requiresReconciliation
    ) => {
        const allocationId = allocation.id;
        const amount = paymentAmounts[allocationId];
        const phoneNumber = phoneNumbers[allocationId]?.trim();

        setPaymentMessages((previous) => ({
            ...previous,
            [allocationId]: null,
        }));

        if (paymentError) {
            setPaymentMessages((previous) => ({
                ...previous,
                [allocationId]: {
                    type: 'warning',
                    text: 'Payment history is unavailable. Refresh your payment information before initiating another payment.',
                },
            }));
            return;
        }

        if (requiresReconciliation) {
            setPaymentMessages((previous) => ({
                ...previous,
                [allocationId]: {
                    type: 'warning',
                    text:
                        'An earlier M-Pesa payment requires reconciliation. ' +
                        'Please wait until its status has been verified ' +
                        'before initiating another payment.',
                },
            }));
            return;
        }

        if (!amount || Number(amount) < 1) {
            setPaymentMessages((previous) => ({
                ...previous,
                [allocationId]: {
                    type: 'error',
                    text: 'Enter a payment amount of at least KES 1.',
                },
            }));
            return;
        }

        if (!Number.isInteger(Number(amount))) {
            setPaymentMessages((previous) => ({
                ...previous,
                [allocationId]: {
                    type: 'error',
                    text: 'M-Pesa payment amounts must be whole numbers.',
                },
            }));
            return;
        }

        if (Number(amount) > availableBalance) {
            setPaymentMessages((previous) => ({
                ...previous,
                [allocationId]: {
                    type: 'error',
                    text: `The amount cannot exceed your available balance of ${formatPrice(availableBalance)}.`,
                },
            }));
            return;
        }

        if (!phoneNumber) {
            setPaymentMessages((previous) => ({
                ...previous,
                [allocationId]: {
                    type: 'error',
                    text: 'Enter the M-Pesa phone number to receive the payment prompt.',
                },
            }));
            return;
        }

        if (allocation.order_status !== 'CONFIRMED') {
            setPaymentMessages((previous) => ({
                ...previous,
                [allocationId]: {
                    type: 'error',
                    text: 'Payment is only available for confirmed orders.',
                },
            }));
            return;
        }

        try {
            setInitiatingAllocation(allocationId);

            const response = await api.post('payments/mpesa/stkpush/', {
                allocation_id: allocationId,
                amount: String(amount),
                phone_number: phoneNumber,
            });

            const result = response.data;

            if (result.reconciliation_required === true) {
                setPaymentMessages((previous) => ({
                    ...previous,
                    [allocationId]: {
                        type: 'warning',
                        text:
                            result.message ||
                            (
                                'Your payment request may have reached Safaricom, ' +
                                'but its outcome could not be confirmed. ' +
                                'Do not initiate another payment until this ' +
                                'transaction has been verified.'
                            ),
                    },
                }));
            } else {
                setPaymentMessages((previous) => ({
                    ...previous,
                    [allocationId]: {
                        type: 'success',
                        text:
                            result.message ||
                            'STK Push request accepted. Awaiting customer confirmation.',
                    },
                }));
            }

            setPaymentAmounts((previous) => ({
                ...previous,
                [allocationId]: '',
            }));

            await loadOrdersAndPayments();
        } catch (err) {
            console.error('M-Pesa payment initiation failed:', err);

            const message =
                err.response?.data?.detail ||
                err.response?.data?.allocation_id?.[0] ||
                err.response?.data?.amount?.[0] ||
                err.response?.data?.phone_number?.[0] ||
                'Unable to initiate the M-Pesa payment. Please try again.';

            const isReconciliationError = message.toLowerCase().includes(
                'reconciliation'
            );

            setPaymentMessages((previous) => ({
                ...previous,
                [allocationId]: {
                    type: isReconciliationError ? 'warning' : 'error',
                    text: message,
                },
            }));

            await loadOrdersAndPayments();
        } finally {
            setInitiatingAllocation(null);
        }
    };

    return (
        <div className="my-orders-page">
            <header className="my-orders-header">
                <Brand to="/dashboard" />

                <nav className="my-orders-nav">
                    <Link to="/dashboard">Dashboard</Link>
                    <Link to="/products">Explore Products</Link>
                    <Link to="/suppliers">Suppliers</Link>
                    <Link to="/groups">Purchasing Groups</Link>
                    <Link to="/my-groups">My Groups</Link>
                    <Link to="/my-orders" className="active">
                        My Orders
                    </Link>
                </nav>
            </header>

            <main className="my-orders-main">
                <section className="my-orders-intro">
                    <div className="my-orders-intro-content">
                        <p className="my-orders-eyebrow">
                            TRADER ACCOUNT
                        </p>

                        <h1>My Orders</h1>

                        <p>
                            Track your confirmed purchasing orders, product
                            allocations, M-Pesa payments and outstanding balances.
                        </p>
                    </div>

                    <Link to="/groups" className="orders-browse-btn">
                        Explore Groups
                    </Link>
                </section>

                {!loading && !error && (
                    <section className="orders-summary">
                        <div className="orders-summary-card">
                            <div className="orders-summary-icon">ORD</div>
                            <div>
                                <p>My Orders</p>
                                <h2>{allocations.length}</h2>
                            </div>
                        </div>

                        <div className="orders-summary-card">
                            <div className="orders-summary-icon">KES</div>
                            <div>
                                <p>Total Amount Due</p>
                                <h2>{formatPrice(totalDue)}</h2>
                            </div>
                        </div>

                        <div className="orders-summary-card">
                            <div className="orders-summary-icon">PAID</div>
                            <div>
                                <p>Successfully Paid</p>
                                <h2>{formatPrice(totalPaid)}</h2>
                            </div>
                        </div>

                        <div className="orders-summary-card">
                            <div className="orders-summary-icon">WAIT</div>
                            <div>
                                <p>Pending Payments</p>
                                <h2>{formatPrice(totalPending)}</h2>
                            </div>
                        </div>

                        <div className="orders-summary-card">
                            <div className="orders-summary-icon">BAL</div>
                            <div>
                                <p>Outstanding Balance</p>
                                <h2>{formatPrice(totalBalance)}</h2>
                            </div>
                        </div>
                    </section>
                )}

                {!loading && !error && totalPending > 0 && (
                    <div className="orders-pending-notice">
                        <strong>{formatPrice(totalPending)}</strong> in payments
                        is awaiting confirmation. Pending payments are not
                        counted as successfully paid.
                    </div>
                )}

                {loading && (
                    <div className="orders-loading">
                        <div className="orders-spinner"></div>
                        <p>Loading your orders and payment history...</p>
                    </div>
                )}

                {!loading && error && (
                    <div className="orders-error">
                        <p>{error}</p>

                        <button
                            type="button"
                            onClick={() => loadOrdersAndPayments(true)}
                            disabled={refreshing}
                        >
                            {refreshing ? 'Loading...' : 'Try Again'}
                        </button>
                    </div>
                )}

                {!loading && !error && paymentError && (
                    <div className="orders-payment-warning">
                        {paymentError}
                    </div>
                )}

                {!loading && !error && allocations.length === 0 && (
                    <div className="orders-empty">
                        <div className="orders-empty-icon">ORD</div>

                        <h2>No orders yet</h2>

                        <p>
                            When your purchasing group closes and its order is
                            generated, your individual order allocation will
                            appear here.
                        </p>

                        <Link to="/groups" className="orders-browse-btn">
                            Explore Purchasing Groups
                        </Link>
                    </div>
                )}

                {!loading && !error && allocations.length > 0 && (
                    <section className="orders-list">
                        <div className="orders-section-heading">
                            <div>
                                <p className="my-orders-eyebrow">
                                    ORDER MANAGEMENT
                                </p>

                                <h2>Your Order Allocations</h2>

                                <p>
                                    These are your individual portions of
                                    supplier orders.
                                </p>
                            </div>

                            <div className="orders-heading-actions">
                                <span>
                                    {allocations.length}{' '}
                                    {allocations.length === 1 ? 'Order' : 'Orders'}
                                </span>

                                <button
                                    type="button"
                                    className="orders-refresh-btn"
                                    onClick={() => loadOrdersAndPayments(true)}
                                    disabled={refreshing}
                                >
                                    {refreshing ? 'Refreshing...' : 'Refresh'}
                                </button>
                            </div>
                        </div>

                        {allocations.map((allocation) => {
                            const summary = paymentSummary[allocation.id] || {
                                paid: 0,
                                pending: 0,
                                records: [],
                            };

                            const due = Number(
                                allocation.total_amount_due || 0
                            );

                            const balance = Math.max(
                                0,
                                due - summary.paid
                            );

                            const availableBalance = Math.max(
                                0,
                                balance - summary.pending
                            );

                            const requiresReconciliation =
                                summary.records.some(
                                    (payment) =>
                                        payment.status === 'PENDING' &&
                                        payment.reconciliation_required === true
                                );

                            const paymentProgress = due > 0
                                ? Math.min(100, (summary.paid / due) * 100)
                                : 0;

                            const orderPayments = [...summary.records].sort(
                                (a, b) =>
                                    new Date(b.created_at) -
                                    new Date(a.created_at)
                            );

                            const isInitiating =
                                initiatingAllocation === allocation.id;

                            const paymentMessage =
                                paymentMessages[allocation.id];

                            return (
                                <article
                                    className="order-card"
                                    key={allocation.id}
                                >
                                    <div className="order-card-header">
                                        <div className="order-card-title">
                                            <span className="order-reference">
                                                ORDER #{allocation.order_id}
                                                {' '}· ALLOCATION #{allocation.id}
                                            </span>

                                            <h3>{allocation.purchasing_group}</h3>

                                            <p>
                                                Supplier:{' '}
                                                <strong>
                                                    {allocation.supplier}
                                                </strong>
                                            </p>
                                        </div>

                                        <span
                                            className={`order-status ${getStatusClass(allocation.order_status)}`}
                                        >
                                            {allocation.order_status}
                                        </span>
                                    </div>

                                    <div className="order-information">
                                        <div>
                                            <span>Order Date</span>
                                            <strong>
                                                {formatDate(allocation.created_at)}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Supplier</span>
                                            <strong>{allocation.supplier}</strong>
                                        </div>

                                        <div>
                                            <span>Order Status</span>
                                            <strong>{allocation.order_status}</strong>
                                        </div>
                                    </div>

                                    <div className="order-products">
                                        <h4>My Allocated Products</h4>

                                        <div className="order-products-table">
                                            <div className="order-product-row order-product-heading">
                                                <span>Product</span>
                                                <span>Quantity</span>
                                                <span>Unit Price</span>
                                                <span>Subtotal</span>
                                            </div>

                                            {(allocation.items || []).map(
                                                (item, index) => (
                                                    <div
                                                        className="order-product-row"
                                                        key={`${item.product}-${index}`}
                                                    >
                                                        <strong>
                                                            {item.product}
                                                        </strong>

                                                        <span>{item.quantity}</span>

                                                        <span>
                                                            {formatPrice(item.unit_price)}
                                                        </span>

                                                        <strong>
                                                            {formatPrice(item.product_cost)}
                                                        </strong>
                                                    </div>
                                                )
                                            )}
                                        </div>
                                    </div>

                                    <div className="order-cost-breakdown">
                                        <div>
                                            <span>Product Cost</span>
                                            <strong>
                                                {formatPrice(allocation.product_cost)}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Shared Expenses</span>
                                            <strong>
                                                {formatPrice(allocation.shared_expense)}
                                            </strong>

                                            <small className="order-cost-share-note">
                                                {allocation.product_cost_share_percentage}% of combined product cost
                                            </small>
                                        </div>

                                        <div className="order-total-due">
                                            <span>Total Amount Due</span>
                                            <strong>{formatPrice(due)}</strong>
                                        </div>
                                    </div>

                                    <div className="order-payment-section">
                                        <div className="order-payment-heading">
                                            <div>
                                                <h4>Payment Overview</h4>

                                                <p>
                                                    Only successfully confirmed
                                                    payments reduce your balance.
                                                </p>
                                            </div>

                                            <span
                                                className={`payment-state ${
                                                    balance <= 0
                                                        ? 'paid'
                                                        : summary.paid > 0
                                                            ? 'partial'
                                                            : 'unpaid'
                                                }`}
                                            >
                                                {balance <= 0
                                                    ? 'PAID'
                                                    : summary.paid > 0
                                                        ? 'PARTIALLY PAID'
                                                        : 'UNPAID'}
                                            </span>
                                        </div>

                                        <div
                                            className="payment-progress-track"
                                            role="progressbar"
                                            aria-label="Order payment progress"
                                            aria-valuenow={Math.round(paymentProgress)}
                                            aria-valuemin="0"
                                            aria-valuemax="100"
                                        >
                                            <div
                                                className="payment-progress-fill"
                                                style={{
                                                    width: `${paymentProgress}%`,
                                                }}
                                            ></div>
                                        </div>

                                        <div className="payment-figures">
                                            <div>
                                                <span>Successfully Paid</span>
                                                <strong>
                                                    {formatPrice(summary.paid)}
                                                </strong>
                                            </div>

                                            <div>
                                                <span>Pending Payments</span>
                                                <strong>
                                                    {formatPrice(summary.pending)}
                                                </strong>
                                            </div>

                                            <div>
                                                <span>Outstanding Balance</span>
                                                <strong>
                                                    {formatPrice(balance)}
                                                </strong>
                                            </div>

                                            <div>
                                                <span>Available to Pay</span>
                                                <strong>
                                                    {formatPrice(availableBalance)}
                                                </strong>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mpesa-payment-box">
                                        <div className="mpesa-payment-heading">
                                            <div className="mpesa-logo">M</div>

                                            <div>
                                                <h4>Pay with M-Pesa</h4>

                                                <p>
                                                    Make a full or partial payment
                                                    using your M-Pesa number.
                                                </p>
                                            </div>
                                        </div>

                                        {paymentError ? (
                                            <div className="mpesa-pending-message">
                                                Payment history could not be verified.
                                                Please refresh your payment information
                                                before initiating another payment.

                                                <button
                                                    type="button"
                                                    className="mpesa-reconciliation-refresh"
                                                    onClick={() => loadOrdersAndPayments(true)}
                                                    disabled={refreshing}
                                                >
                                                    {refreshing
                                                        ? 'Refreshing...'
                                                        : 'Refresh Payment Information'}
                                                </button>
                                            </div>
                                        ) : requiresReconciliation ? (
                                            <div className="mpesa-reconciliation-warning">
                                                <strong>
                                                    Payment verification required
                                                </strong>

                                                <p>
                                                    An earlier M-Pesa transaction
                                                    could not be confirmed automatically.
                                                    Your payment is still being held as
                                                    pending while its status is verified.
                                                </p>

                                                <p>
                                                    Do not initiate another payment
                                                    for this allocation until the
                                                    earlier transaction has been
                                                    reconciled.
                                                </p>

                                                <button
                                                    type="button"
                                                    className="mpesa-reconciliation-refresh"
                                                    onClick={() => loadOrdersAndPayments(true)}
                                                    disabled={refreshing}
                                                >
                                                    {refreshing
                                                        ? 'Refreshing...'
                                                        : 'Refresh Payment Status'}
                                                </button>
                                            </div>
                                        ) : balance <= 0 ? (
                                            <div className="mpesa-paid-message">
                                                This allocation has been fully paid.
                                            </div>
                                        ) : availableBalance <= 0 ? (
                                            <div className="mpesa-pending-message">
                                                Your available balance is currently
                                                reserved by pending payment(s).
                                                Wait for confirmation before making
                                                another payment.
                                            </div>
                                        ) : allocation.order_status !== 'CONFIRMED' ? (
                                            <div className="mpesa-pending-message">
                                                M-Pesa payments will be available
                                                after the supplier confirms this order.
                                            </div>
                                        ) : (
                                            <form
                                                className="mpesa-payment-form"
                                                onSubmit={(event) => {
                                                    event.preventDefault();

                                                    handleInitiatePayment(
                                                        allocation,
                                                        availableBalance,
                                                        requiresReconciliation
                                                    );
                                                }}
                                            >
                                                <div className="mpesa-form-fields">
                                                    <label>
                                                        M-Pesa Phone Number

                                                        <input
                                                            type="tel"
                                                            placeholder="0712345678"
                                                            value={
                                                                phoneNumbers[allocation.id] || ''
                                                            }
                                                            onChange={(event) =>
                                                                handlePhoneChange(
                                                                    allocation.id,
                                                                    event.target.value
                                                                )
                                                            }
                                                            required
                                                        />
                                                    </label>

                                                    <label>
                                                        Amount (KES)

                                                        <input
                                                            type="number"
                                                            min="1"
                                                            max={Math.floor(availableBalance)}
                                                            step="1"
                                                            placeholder="Enter amount"
                                                            value={
                                                                paymentAmounts[allocation.id] || ''
                                                            }
                                                            onChange={(event) =>
                                                                handleAmountChange(
                                                                    allocation.id,
                                                                    event.target.value
                                                                )
                                                            }
                                                            required
                                                        />
                                                    </label>
                                                </div>

                                                <p className="mpesa-available-hint">
                                                    Maximum available payment:{' '}
                                                    <strong>
                                                        {formatPrice(availableBalance)}
                                                    </strong>
                                                </p>

                                                <button
                                                    type="submit"
                                                    className="mpesa-pay-btn"
                                                    disabled={
                                                        isInitiating ||
                                                        availableBalance < 1 ||
                                                        !!paymentError
                                                    }
                                                >
                                                    {isInitiating
                                                        ? 'Sending STK Push...'
                                                        : 'Pay with M-Pesa'}
                                                </button>
                                            </form>
                                        )}

                                        {isInitiating && (
                                            <p className="mpesa-waiting-message">
                                                Sending your payment request. Please wait...
                                            </p>
                                        )}

                                        {paymentMessage && (
                                            <div
                                                className={`mpesa-result-message ${paymentMessage.type}`}
                                                role="status"
                                            >
                                                {paymentMessage.text}
                                            </div>
                                        )}

                                        <p className="mpesa-security-note">
                                            Your payment is only marked as successful
                                            after M-Pesa confirms the transaction.
                                        </p>
                                    </div>

                                    <div className="order-payment-history">
                                        <h4>M-Pesa Payment History</h4>

                                        {orderPayments.length === 0 ? (
                                            <p className="no-payment-records">
                                                No payment records for this order yet.
                                            </p>
                                        ) : (
                                            <div className="payment-history-list">
                                                {orderPayments.map((payment) => (
                                                    <div
                                                        className="payment-history-item"
                                                        key={payment.id}
                                                    >
                                                        <div className="payment-history-main">
                                                            <strong>
                                                                {formatPrice(payment.amount)}
                                                            </strong>

                                                            <span>
                                                                {formatDate(payment.created_at)}
                                                            </span>

                                                            {payment.transaction_reference && (
                                                                <small>
                                                                    Receipt:{' '}
                                                                    {payment.transaction_reference}
                                                                </small>
                                                            )}

                                                            {payment.phone_number && (
                                                                <small>
                                                                    Phone:{' '}
                                                                    {payment.phone_number}
                                                                </small>
                                                            )}

                                                            {payment.status === 'PENDING' &&
                                                                payment.reconciliation_required === true && (
                                                                    <small className="payment-reconciliation-label">
                                                                        Verification required.
                                                                        Do not retry this payment.
                                                                    </small>
                                                                )}
                                                        </div>

                                                        <span
                                                            className={`payment-status ${getStatusClass(payment.status)}`}
                                                        >
                                                            {payment.status}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </section>
                )}
            </main>
        </div>
    );
}

export default MyOrders;
