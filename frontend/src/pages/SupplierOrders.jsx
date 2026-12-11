
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Brand from '../components/Brand';

import './SupplierOrders.css';


const formatCurrency = (amount) => {
    const value = Number(amount || 0);

    return new Intl.NumberFormat('en-KE', {
        style: 'currency',
        currency: 'KES',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(value);
};


const formatDate = (dateValue) => {
    if (!dateValue) return 'Not available';

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) return 'Not available';

    return date.toLocaleString('en-KE', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};


const getStatusLabel = (status) => {
    const labels = {
        PENDING: 'Pending approval',
        CONFIRMED: 'Confirmed',
        PROCESSING: 'Processing',
        FULFILLED: 'Fulfilled',
        CANCELLED: 'Cancelled',
    };

    return labels[status] || status || 'Unknown';
};

const expenseCategories = [
    ['TRANSPORT', 'Transportation'],
    ['HANDLING', 'Loading and handling'],
    ['PACKAGING', 'Packaging'],
    ['OTHER', 'Other expenses'],
];


function SupplierOrders() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [expandedOrder, setExpandedOrder] = useState(null);

    const [approvalNotes, setApprovalNotes] = useState({});
    const [approvingOrder, setApprovingOrder] = useState(null);
    const [expenseForms, setExpenseForms] = useState({});
    const [savingExpenseOrder, setSavingExpenseOrder] = useState(null);
    const [deletingExpense, setDeletingExpense] = useState(null);

    const fetchOrders = useCallback(async (showRefresh = false) => {
        try {
            if (showRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError('');

            const response = await api.get('supplier-orders/');

            setOrders(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            console.error('Failed to load supplier orders:', err);

            setError(
                err.response?.data?.error ||
                err.response?.data?.detail ||
                'Unable to load incoming orders. Please try again.'
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchOrders();
    }, [fetchOrders]);

    useEffect(() => {
        const intervalId = window.setInterval(() => {
            fetchOrders(true);
        }, 15000);

        return () => window.clearInterval(intervalId);
    }, [fetchOrders]);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const handleRefresh = async () => {
        setSuccessMessage('');
        await fetchOrders(true);
    };

    const handleApproval = async (order) => {
        if (order.status !== 'PENDING') return;

        const confirmed = window.confirm(
            `Are you sure you want to approve Order #${order.id}? ` +
            'This will generate trader order allocations.'
        );

        if (!confirmed) return;

        try {
            setApprovingOrder(order.id);
            setError('');
            setSuccessMessage('');

            const notes = approvalNotes[order.id] || '';

            const response = await api.post(
                `orders/${order.id}/approve/`,
                { notes }
            );

            setSuccessMessage(
                response.data?.message ||
                `Order #${order.id} has been approved successfully.`
            );

            setExpandedOrder(null);

            await fetchOrders(true);
        } catch (err) {
            console.error('Order approval failed:', err);

            setError(
                err.response?.data?.error ||
                err.response?.data?.detail ||
                'Unable to approve this order. Please try again.'
            );
        } finally {
            setApprovingOrder(null);
        }
    };

    const orderCounts = useMemo(() => {
        return {
            all: orders.length,
            pending: orders.filter(
                (order) => order.status === 'PENDING'
            ).length,
            confirmed: orders.filter(
                (order) => order.status === 'CONFIRMED'
            ).length,
            fulfilled: orders.filter(
                (order) => order.status === 'FULFILLED'
            ).length,
        };
    }, [orders]);

    const filteredOrders = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();

        return orders.filter((order) => {
            const matchesStatus =
                statusFilter === 'ALL' ||
                order.status === statusFilter;

            const searchableText = [
                order.id,
                order.group_title,
                order.status,
                ...(order.items || []).map((item) => item.product_name),
            ]
                .join(' ')
                .toLowerCase();

            const matchesSearch =
                !query || searchableText.includes(query);

            return matchesStatus && matchesSearch;
        });
    }, [orders, searchTerm, statusFilter]);

    const toggleOrderDetails = (orderId) => {
        setExpandedOrder((current) =>
            current === orderId ? null : orderId
        );
    };

    const updateApprovalNotes = (orderId, value) => {
        setApprovalNotes((current) => ({
            ...current,
            [orderId]: value,
        }));
    };

    const updateExpenseForm = (orderId, field, value) => {
        setExpenseForms((current) => ({
            ...current,
            [orderId]: {
                category: 'TRANSPORT',
                description: '',
                amount: '',
                ...current[orderId],
                [field]: value,
            },
        }));
    };

    const handleAddExpense = async (event, order) => {
        event.preventDefault();
        const expense = expenseForms[order.id] || {
            category: 'TRANSPORT',
            description: '',
            amount: '',
        };

        try {
            setSavingExpenseOrder(order.id);
            setError('');
            setSuccessMessage('');

            const response = await api.post(
                `orders/${order.id}/expenses/`,
                expense
            );

            setOrders((current) => current.map((item) => (
                item.id === order.id
                    ? { ...item, expenses: [...(item.expenses || []), response.data] }
                    : item
            )));
            setExpenseForms((current) => ({
                ...current,
                [order.id]: {
                    category: 'TRANSPORT',
                    description: '',
                    amount: '',
                },
            }));
            setSuccessMessage('Shared expense added to the order.');
        } catch (err) {
            console.error('Failed to add procurement expense:', err);
            setError(
                err.response?.data?.detail ||
                Object.values(err.response?.data || {})
                    .flat()
                    .filter((value) => typeof value === 'string')
                    .join(' ') ||
                'Unable to add this expense. Please try again.'
            );
        } finally {
            setSavingExpenseOrder(null);
        }
    };

    const handleDeleteExpense = async (order, expense) => {
        if (!window.confirm(`Remove ${expense.description} from this order?`)) {
            return;
        }

        const mutationId = `${order.id}:${expense.id}`;

        try {
            setDeletingExpense(mutationId);
            setError('');
            setSuccessMessage('');

            await api.delete(
                `orders/${order.id}/expenses/${expense.id}/`
            );

            setOrders((current) => current.map((item) => (
                item.id === order.id
                    ? {
                        ...item,
                        expenses: (item.expenses || []).filter(
                            (savedExpense) => savedExpense.id !== expense.id
                        ),
                    }
                    : item
            )));
            setSuccessMessage('Shared expense removed from the order.');
        } catch (err) {
            console.error('Failed to remove procurement expense:', err);
            setError(
                err.response?.data?.detail ||
                'Unable to remove this expense. Please try again.'
            );
        } finally {
            setDeletingExpense(null);
        }
    };

    return (
        <div className="supplier-orders-page">

            {/* Header */}
            <header className="supplier-orders-header">
                <Brand
                    to="/supplier-dashboard"
                    className="supplier-orders-brand"
                />

                <nav className="supplier-orders-nav">
                    <Link to="/supplier-dashboard">
                        Dashboard
                    </Link>

                    <Link to="/products">
                        Explore Products
                    </Link>

                    <Link to="/groups">
                        Purchasing Groups
                    </Link>

                    <Link
                        to="/supplier-orders"
                        className="active"
                    >
                        Incoming Orders
                    </Link>
                </nav>

                <div className="supplier-orders-user">
                    <div className="supplier-orders-user-info">
                        <strong>
                            {user?.username || 'Supplier'}
                        </strong>

                        <span>Supplier Account</span>
                    </div>

                    <button
                        type="button"
                        className="supplier-orders-logout"
                        onClick={handleLogout}
                    >
                        Log Out
                    </button>
                </div>
            </header>


            <main className="supplier-orders-main">

                {/* Page heading */}
                <section className="supplier-orders-heading">
                    <div>
                        <span className="supplier-orders-eyebrow">
                            SUPPLIER MANAGEMENT
                        </span>

                        <h1>Incoming Orders</h1>

                        <p>
                            Review purchasing group orders, inspect product
                            quantities, and approve orders from traders.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="supplier-orders-refresh"
                        onClick={handleRefresh}
                        disabled={refreshing || loading}
                    >
                        <span className={refreshing ? 'refresh-spinning' : ''}>
                            ↻
                        </span>

                        {refreshing ? 'Refreshing...' : 'Refresh Orders'}
                    </button>
                </section>


                {/* Notifications */}
                {successMessage && (
                    <div className="supplier-orders-alert success">
                        <span>✓</span>
                        {successMessage}

                        <button
                            type="button"
                            onClick={() => setSuccessMessage('')}
                            aria-label="Dismiss success message"
                        >
                            ×
                        </button>
                    </div>
                )}

                {error && (
                    <div className="supplier-orders-alert error">
                        <span>!</span>
                        {error}

                        <button
                            type="button"
                            onClick={() => setError('')}
                            aria-label="Dismiss error message"
                        >
                            ×
                        </button>
                    </div>
                )}


                {/* Summary cards */}
                <section className="supplier-orders-stats">

                    <button
                        type="button"
                        className={`supplier-order-stat ${
                            statusFilter === 'ALL' ? 'selected' : ''
                        }`}
                        onClick={() => setStatusFilter('ALL')}
                    >
                        <span className="stat-label">All Orders</span>
                        <strong>{orderCounts.all}</strong>
                        <span className="stat-description">
                            Orders received
                        </span>
                    </button>

                    <button
                        type="button"
                        className={`supplier-order-stat pending ${
                            statusFilter === 'PENDING' ? 'selected' : ''
                        }`}
                        onClick={() => setStatusFilter('PENDING')}
                    >
                        <span className="stat-label">Pending Approval</span>
                        <strong>{orderCounts.pending}</strong>
                        <span className="stat-description">
                            Awaiting your decision
                        </span>
                    </button>

                    <button
                        type="button"
                        className={`supplier-order-stat confirmed ${
                            statusFilter === 'CONFIRMED' ? 'selected' : ''
                        }`}
                        onClick={() => setStatusFilter('CONFIRMED')}
                    >
                        <span className="stat-label">Confirmed</span>
                        <strong>{orderCounts.confirmed}</strong>
                        <span className="stat-description">
                            Approved orders
                        </span>
                    </button>

                    <button
                        type="button"
                        className={`supplier-order-stat fulfilled ${
                            statusFilter === 'FULFILLED' ? 'selected' : ''
                        }`}
                        onClick={() => setStatusFilter('FULFILLED')}
                    >
                        <span className="stat-label">Fulfilled</span>
                        <strong>{orderCounts.fulfilled}</strong>
                        <span className="stat-description">
                            Completed orders
                        </span>
                    </button>

                </section>


                {/* Search and filters */}
                <section className="supplier-orders-toolbar">
                    <div className="supplier-orders-search">
                        <span>⌕</span>

                        <input
                            type="search"
                            placeholder="Search by order ID, group or product..."
                            value={searchTerm}
                            onChange={(event) =>
                                setSearchTerm(event.target.value)
                            }
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(event) =>
                            setStatusFilter(event.target.value)
                        }
                        aria-label="Filter orders by status"
                    >
                        <option value="ALL">All statuses</option>
                        <option value="PENDING">Pending approval</option>
                        <option value="CONFIRMED">Confirmed</option>
                        <option value="PROCESSING">Processing</option>
                        <option value="FULFILLED">Fulfilled</option>
                        <option value="CANCELLED">Cancelled</option>
                    </select>
                </section>


                {/* Orders list */}
                <section className="supplier-orders-list-section">

                    <div className="supplier-orders-list-heading">
                        <div>
                            <h2>Order Records</h2>
                            <p>
                                {filteredOrders.length} order
                                {filteredOrders.length === 1 ? '' : 's'} found
                            </p>
                        </div>
                    </div>


                    {loading ? (
                        <div className="supplier-orders-state">
                            <div className="supplier-orders-spinner"></div>
                            <h3>Loading incoming orders...</h3>
                            <p>Please wait while we retrieve your orders.</p>
                        </div>
                    ) : filteredOrders.length === 0 ? (
                        <div className="supplier-orders-state">
                            <div className="supplier-orders-empty-icon">
                                ↗
                            </div>

                            <h3>
                                {orders.length === 0
                                    ? 'No incoming orders yet'
                                    : 'No matching orders found'}
                            </h3>

                            <p>
                                {orders.length === 0
                                    ? 'Orders created from purchasing groups assigned to your supplier account will appear here.'
                                    : 'Try changing your search term or selected status.'}
                            </p>

                            {(searchTerm || statusFilter !== 'ALL') && (
                                <button
                                    type="button"
                                    className="supplier-orders-clear"
                                    onClick={() => {
                                        setSearchTerm('');
                                        setStatusFilter('ALL');
                                    }}
                                >
                                    Clear Filters
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="supplier-orders-list">

                            {filteredOrders.map((order) => {
                                const isExpanded =
                                    expandedOrder === order.id;

                                const isApproving =
                                    approvingOrder === order.id;

                                return (
                                    <article
                                        className={`supplier-order-card ${
                                            isExpanded ? 'expanded' : ''
                                        }`}
                                        key={order.id}
                                    >

                                        {/* Order summary */}
                                        <div className="supplier-order-card-main">

                                            <div className="supplier-order-identity">
                                                <span className="supplier-order-id">
                                                    ORDER #{order.id}
                                                </span>

                                                <h3>
                                                    {order.group_title ||
                                                        'Purchasing Group'}
                                                </h3>

                                                <span className="supplier-order-date">
                                                    Created {formatDate(order.created_at)}
                                                </span>
                                            </div>

                                            <div className="supplier-order-total">
                                                <span>Order Total</span>
                                                <strong>
                                                    {formatCurrency(order.total_amount)}
                                                </strong>
                                            </div>

                                            <div className="supplier-order-status-area">
                                                <span
                                                    className={`supplier-order-status ${
                                                        (order.status || '').toLowerCase()
                                                    }`}
                                                >
                                                    {getStatusLabel(order.status)}
                                                </span>

                                                <button
                                                    type="button"
                                                    className="supplier-order-details-button"
                                                    onClick={() =>
                                                        toggleOrderDetails(order.id)
                                                    }
                                                >
                                                    {isExpanded
                                                        ? 'Hide Details'
                                                        : 'View Details'}

                                                    <span>
                                                        {isExpanded ? '−' : '+'}
                                                    </span>
                                                </button>
                                            </div>

                                        </div>


                                        {/* Expanded order details */}
                                        {isExpanded && (
                                            <div className="supplier-order-details">

                                                <div className="supplier-order-details-heading">
                                                    <div>
                                                        <h4>Order Breakdown</h4>
                                                        <p>
                                                            Products included in this purchasing group order.
                                                        </p>
                                                    </div>
                                                </div>


                                                <div className="supplier-order-table-wrapper">
                                                    <table className="supplier-order-items-table">
                                                        <thead>
                                                        <tr>
                                                            <th>Product</th>
                                                            <th>Quantity</th>
                                                            <th>Unit Price</th>
                                                            <th>Line Total</th>
                                                        </tr>
                                                        </thead>

                                                        <tbody>
                                                        {(order.items || []).map(
                                                            (item, index) => (
                                                                <tr key={`${order.id}-${index}`}>
                                                                    <td>
                                                                        <strong>
                                                                            {item.product_name}
                                                                        </strong>
                                                                    </td>

                                                                    <td>
                                                                        {item.quantity}
                                                                    </td>

                                                                    <td>
                                                                        {formatCurrency(item.unit_price)}
                                                                    </td>

                                                                    <td>
                                                                        <strong>
                                                                            {formatCurrency(item.line_total)}
                                                                        </strong>
                                                                    </td>
                                                                </tr>
                                                            )
                                                        )}
                                                        </tbody>
                                                    </table>
                                                </div>


                                                <div className="supplier-order-meta">

                                                    <div>
                                                        <span>Order Created</span>
                                                        <strong>
                                                            {formatDate(order.created_at)}
                                                        </strong>
                                                    </div>

                                                    {order.supplier_approved_at && (
                                                        <div>
                                                            <span>Approved On</span>
                                                            <strong>
                                                                {formatDate(order.supplier_approved_at)}
                                                            </strong>
                                                        </div>
                                                    )}

                                                    {order.supplier_reference && (
                                                        <div>
                                                            <span>Supplier Reference</span>
                                                            <strong>
                                                                {order.supplier_reference}
                                                            </strong>
                                                        </div>
                                                    )}

                                                    {order.supplier_notes && (
                                                        <div className="supplier-order-existing-notes">
                                                            <span>Supplier Notes</span>
                                                            <strong>
                                                                {order.supplier_notes}
                                                            </strong>
                                                        </div>
                                                    )}

                                                </div>

                                                <section className="supplier-order-expenses">
                                                    <div className="supplier-order-expenses-heading">
                                                        <div>
                                                            <h4>Shared procurement expenses</h4>
                                                            <p>
                                                                Add costs such as transport or handling before approving.
                                                                Traders share these in proportion to their product costs;
                                                                they are added to, not included in, the product order total.
                                                            </p>
                                                        </div>
                                                        <strong>
                                                            {formatCurrency(
                                                                (order.expenses || []).reduce(
                                                                    (total, expense) =>
                                                                        total + Number(expense.amount || 0),
                                                                    0
                                                                )
                                                            )}
                                                        </strong>
                                                    </div>

                                                    {(order.expenses || []).length > 0 ? (
                                                        <ul className="supplier-order-expense-list">
                                                            {order.expenses.map((expense) => {
                                                                const categoryLabel =
                                                                    expenseCategories.find(
                                                                        ([value]) => value === expense.category
                                                                    )?.[1] || expense.category;
                                                                const mutationId =
                                                                    `${order.id}:${expense.id}`;

                                                                return (
                                                                    <li key={expense.id}>
                                                                        <div>
                                                                            <strong>{expense.description}</strong>
                                                                            <span>{categoryLabel}</span>
                                                                        </div>
                                                                        <strong>
                                                                            {formatCurrency(expense.amount)}
                                                                        </strong>
                                                                        {order.status === 'PENDING' && (
                                                                            <button
                                                                                type="button"
                                                                                className="supplier-order-expense-remove"
                                                                                onClick={() =>
                                                                                    handleDeleteExpense(order, expense)
                                                                                }
                                                                                disabled={
                                                                                    deletingExpense !== null ||
                                                                                    savingExpenseOrder === order.id ||
                                                                                    approvingOrder === order.id
                                                                                }
                                                                                aria-label={`Remove ${expense.description}`}
                                                                            >
                                                                                {deletingExpense === mutationId
                                                                                    ? 'Removing…'
                                                                                    : 'Remove'}
                                                                            </button>
                                                                        )}
                                                                    </li>
                                                                );
                                                            })}
                                                        </ul>
                                                    ) : (
                                                        <p className="supplier-order-no-expenses">
                                                            No shared expenses added.
                                                        </p>
                                                    )}

                                                    {order.status === 'PENDING' && (
                                                        <form
                                                            className="supplier-order-expense-form"
                                                            onSubmit={(event) =>
                                                                handleAddExpense(event, order)
                                                            }
                                                        >
                                                            <label>
                                                                Expense type
                                                                <select
                                                                    value={
                                                                        expenseForms[order.id]?.category ||
                                                                        'TRANSPORT'
                                                                    }
                                                                    disabled={
                                                                        savingExpenseOrder !== null ||
                                                                        deletingExpense !== null ||
                                                                        approvingOrder === order.id
                                                                    }
                                                                    onChange={(event) =>
                                                                        updateExpenseForm(
                                                                            order.id,
                                                                            'category',
                                                                            event.target.value
                                                                        )
                                                                    }
                                                                >
                                                                    {expenseCategories.map(([value, label]) => (
                                                                        <option key={value} value={value}>
                                                                            {label}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                            </label>

                                                            <label>
                                                                Description
                                                                <input
                                                                    value={
                                                                        expenseForms[order.id]?.description || ''
                                                                    }
                                                                    onChange={(event) =>
                                                                        updateExpenseForm(
                                                                            order.id,
                                                                            'description',
                                                                            event.target.value
                                                                        )
                                                                    }
                                                                    maxLength={255}
                                                                    placeholder="e.g. Delivery to Nairobi"
                                                                    required
                                                                    disabled={
                                                                        savingExpenseOrder !== null ||
                                                                        deletingExpense !== null ||
                                                                        approvingOrder === order.id
                                                                    }
                                                                />
                                                            </label>

                                                            <label>
                                                                Amount (KES)
                                                                <input
                                                                    type="number"
                                                                    min="0.01"
                                                                    step="0.01"
                                                                    value={
                                                                        expenseForms[order.id]?.amount || ''
                                                                    }
                                                                    onChange={(event) =>
                                                                        updateExpenseForm(
                                                                            order.id,
                                                                            'amount',
                                                                            event.target.value
                                                                        )
                                                                    }
                                                                    required
                                                                    disabled={
                                                                        savingExpenseOrder !== null ||
                                                                        deletingExpense !== null ||
                                                                        approvingOrder === order.id
                                                                    }
                                                                />
                                                            </label>

                                                            <button
                                                                type="submit"
                                                                disabled={
                                                                    savingExpenseOrder !== null ||
                                                                    deletingExpense !== null ||
                                                                    approvingOrder === order.id
                                                                }
                                                            >
                                                                {savingExpenseOrder === order.id
                                                                    ? 'Adding…'
                                                                    : 'Add expense'}
                                                            </button>
                                                        </form>
                                                    )}
                                                </section>

                                                {/* Approval section */}
                                                {order.status === 'PENDING' && (
                                                    <div className="supplier-order-approval">

                                                        <div>
                                                            <h4>Approve This Order</h4>

                                                            <p>
                                                                Review the order details before confirming.
                                                                Approval will generate individual trader allocations.
                                                            </p>
                                                        </div>

                                                        <label htmlFor={`approval-notes-${order.id}`}>
                                                            Approval Notes
                                                            <span> (Optional)</span>
                                                        </label>

                                                        <textarea
                                                            id={`approval-notes-${order.id}`}
                                                            rows="3"
                                                            placeholder="Add any relevant notes about this order..."
                                                            value={approvalNotes[order.id] || ''}
                                                            onChange={(event) =>
                                                                updateApprovalNotes(
                                                                    order.id,
                                                                    event.target.value
                                                                )
                                                            }
                                                        />

                                                        <button
                                                            type="button"
                                                            className="supplier-order-approve-button"
                                                            onClick={() =>
                                                                handleApproval(order)
                                                            }
                                                            disabled={
                                                                approvingOrder !== null ||
                                                                savingExpenseOrder === order.id ||
                                                                deletingExpense?.startsWith(`${order.id}:`)
                                                            }
                                                        >
                                                            {isApproving
                                                                ? 'Approving Order...'
                                                                : 'Approve Order'}
                                                        </button>

                                                    </div>
                                                )}

                                                {order.status !== 'PENDING' && (
                                                    <div className="supplier-order-readonly-note">
                                                        This order is no longer awaiting supplier approval.
                                                    </div>
                                                )}

                                            </div>
                                        )}

                                    </article>
                                );
                            })}

                        </div>
                    )}

                </section>

            </main>


            <footer className="supplier-orders-footer">
                <span>
                    © {new Date().getFullYear()} TradePamoja
                </span>

                <span>
                    Powering collective purchasing for small businesses.
                </span>
            </footer>

        </div>
    );
}

export default SupplierOrders;
