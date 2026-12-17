
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Brand from '../components/Brand';
import api from '../services/api';
import './SupplierDashboard.css';

function SupplierDashboard() {
    const { logout } = useAuth();
    const navigate = useNavigate();

    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const fetchDashboardData = useCallback(async () => {
        try {
            setLoading(true);
            setError('');

            const response = await api.get('supplier/dashboard/');
            setDashboard(response.data);
        } catch (err) {
            console.error('Supplier dashboard error:', err);

            setError(
                err.response?.data?.error ||
                err.response?.data?.detail ||
                'Unable to load supplier dashboard. Please try again.'
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const formatCurrency = (amount) => {
        return `KES ${Number(amount || 0).toLocaleString('en-KE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;
    };

    const formatDate = (date) => {
        if (!date) return '—';

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return '—';
        }

        return parsedDate.toLocaleDateString('en-KE', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        });
    };

    const getStatusClass = (status) => {
        switch (status) {
            case 'PENDING':
                return 'supplier-status pending';
            case 'CONFIRMED':
                return 'supplier-status confirmed';
            case 'PROCESSING':
                return 'supplier-status processing';
            case 'FULFILLED':
                return 'supplier-status fulfilled';
            case 'CANCELLED':
                return 'supplier-status cancelled';
            default:
                return 'supplier-status';
        }
    };

    if (loading) {
        return (
            <div className="supplier-dashboard-loading">
                <div className="supplier-loading-logo">
                    <Brand to="/supplier-dashboard" size="compact" />
                </div>

                <div
                    className="spinner-border text-success"
                    role="status"
                >
                    <span className="visually-hidden">Loading...</span>
                </div>

                <p>Preparing your supplier dashboard...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="supplier-dashboard-page supplier-error-page">
                <div className="supplier-error-container">
                    <div className="supplier-error-icon">!</div>

                    <span className="supplier-eyebrow">
                        DASHBOARD UNAVAILABLE
                    </span>

                    <h2>Something went wrong</h2>

                    <p>{error}</p>

                    <button
                        type="button"
                        className="supplier-primary-button"
                        onClick={fetchDashboardData}
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    if (!dashboard) return null;

    const businessName = dashboard.business_name || 'Your Business';
    const businessInitial = businessName.charAt(0).toUpperCase();

    const stats = [
        {
            label: 'Total Products',
            value: dashboard.total_products ?? 0,
            note: `${dashboard.available_products ?? 0} currently available`,
            icon: '▦',
            iconClass: 'products-icon',
        },
        {
            label: 'Active Groups',
            value: dashboard.active_groups ?? 0,
            note: 'Open purchasing groups',
            icon: '◉',
            iconClass: 'groups-icon',
        },
        {
            label: 'Incoming Orders',
            value: dashboard.incoming_orders ?? 0,
            note: 'Orders received by your business',
            icon: '▤',
            iconClass: 'orders-icon',
        },
        {
            label: 'Pending Approvals',
            value: dashboard.pending_approvals ?? 0,
            note: 'Awaiting your review',
            icon: '◷',
            iconClass: 'pending-icon',
        },
    ];

    const quickActions = [
        {
            to: '/products',
            icon: '▦',
            title: 'Explore Products',
            description: 'Browse available products',
        },
        {
            to: '/create-group',
            icon: '+',
            title: 'Create Purchasing Group',
            description: 'Start a new bulk purchase',
        },
        {
            to: '/groups',
            icon: '◉',
            title: 'Purchasing Groups',
            description: 'Monitor active groups',
        },
        {
            to: '/supplier-orders',
            icon: '▤',
            title: 'Incoming Orders',
            description: 'Review and approve purchases',
        },
    ];

    return (
        <div className="supplier-dashboard-page">

            {/* Sidebar */}
            <aside className="supplier-sidebar">

                <div className="supplier-brand">
                    <Brand
                        to="/supplier-dashboard"
                        size="compact"
                        className="tp-sidebar-brand"
                    />

                    <span className="supplier-portal-label">
                        SUPPLIER PORTAL
                    </span>
                </div>

                <nav
                    className="supplier-sidebar-nav"
                    aria-label="Supplier navigation"
                >
                    <span className="supplier-nav-label">
                        MAIN MENU
                    </span>

                    <Link
                        to="/supplier-dashboard"
                        className="supplier-nav-link active"
                        aria-current="page"
                    >
                        <span className="supplier-nav-icon">▦</span>
                        Dashboard
                    </Link>

                    <Link
                        to="/products"
                        className="supplier-nav-link"
                    >
                        <span className="supplier-nav-icon">▣</span>
                        Explore Products
                    </Link>

                    <Link
                        to="/groups"
                        className="supplier-nav-link"
                    >
                        <span className="supplier-nav-icon">◉</span>
                        Purchasing Groups
                    </Link>

                    <Link
                        to="/supplier-orders"
                        className="supplier-nav-link"
                    >
                        <span className="supplier-nav-icon">▤</span>
                        Incoming Orders
                    </Link>

                    <Link
                        to="/create-group"
                        className="supplier-nav-link"
                    >
                        <span className="supplier-nav-icon">+</span>
                        Create Group
                    </Link>

                    <span className="supplier-nav-label">
                        ACCOUNT
                    </span>

                    <Link
                        to="/suppliers"
                        className="supplier-nav-link"
                    >
                        <span className="supplier-nav-icon">◇</span>
                        Supplier Directory
                    </Link>
                </nav>

                <div className="supplier-sidebar-bottom">

                    <div className="supplier-account">
                        <div className="supplier-avatar">
                            {businessInitial}
                        </div>

                        <div className="supplier-account-info">
                            <strong title={businessName}>
                                {businessName}
                            </strong>

                            <span>Supplier Account</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="supplier-logout-button"
                        onClick={handleLogout}
                    >
                        <span>↪</span>
                        Log Out
                    </button>

                </div>
            </aside>

            {/* Main content */}
            <main className="supplier-main">

                {/* Top bar */}
                <header className="supplier-topbar">

                    <div className="supplier-topbar-heading">
                        <span className="supplier-page-kicker">
                            BUSINESS MANAGEMENT
                        </span>

                        <h1>Supplier Dashboard</h1>

                        <p>
                            Manage your business, products and customer orders.
                        </p>
                    </div>

                    <div
                        className={`supplier-profile-status ${
                            dashboard.is_verified
                                ? 'verified'
                                : 'unverified'
                        }`}
                    >
                        <span className="supplier-online-dot"></span>

                        {dashboard.is_verified
                            ? 'Verified Supplier'
                            : 'Verification Pending'}
                    </div>

                </header>

                {/* Welcome panel */}
                <section className="supplier-welcome">

                    <div className="supplier-welcome-content">

                        <span className="supplier-eyebrow">
                            YOUR BUSINESS OVERVIEW
                        </span>

                        <h2>
                            Welcome back, {businessName}
                        </h2>

                        <p>
                            Your supplier workspace gives you a clear view
                            of your products, purchasing groups and incoming
                            customer orders.
                        </p>

                        <div className="supplier-business-location">
                            <span
                                className="supplier-location-icon"
                                aria-hidden="true"
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    width="20"
                                    height="20"
                                    fill="none"
                                    xmlns="http://www.w3.org/2000/svg"
                                >
                                    <path
                                        d="M20 10C20 15.2 12 22 12 22S4 15.2 4 10a8 8 0 1 1 16 0Z"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                    <circle
                                        cx="12"
                                        cy="10"
                                        r="2.7"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                    />
                                </svg>
                            </span>

                            {dashboard.business_location ||
                                'Business location not provided'}
                        </div>

                        <div className="supplier-welcome-actions">
                            <Link
                                to="/supplier-orders"
                                className="supplier-welcome-button"
                            >
                                Manage Orders
                                <span>→</span>
                            </Link>

                            <Link
                                to="/create-group"
                                className="supplier-welcome-secondary"
                            >
                                Create a Group
                            </Link>
                        </div>

                    </div>

                    <div className="supplier-welcome-decoration">
                        <div className="supplier-decoration-circle">
                            <Brand
                                to="/supplier-dashboard"
                                showName={false}
                                size="large"
                                className="supplier-welcome-brand"
                            />
                        </div>

                        <div className="supplier-decoration-caption">
                            TRADE TOGETHER.
                            <br />
                            GROW TOGETHER.
                        </div>
                    </div>

                </section>

                {/* Statistics */}
                <section className="supplier-stats-grid">

                    {stats.map((stat) => (
                        <div
                            className="supplier-stat-card"
                            key={stat.label}
                        >
                            <div className="supplier-stat-top">
                                <span className="supplier-stat-label">
                                    {stat.label}
                                </span>

                                <div
                                    className={`supplier-stat-icon ${stat.iconClass}`}
                                >
                                    {stat.icon}
                                </div>
                            </div>

                            <div className="supplier-stat-value">
                                {stat.value}
                            </div>

                            <div className="supplier-stat-note">
                                {stat.note}
                            </div>
                        </div>
                    ))}

                </section>

                {/* Quick actions */}
                <section className="supplier-section">

                    <div className="supplier-section-heading">
                        <div>
                            <span className="supplier-section-kicker">
                                GET THINGS DONE
                            </span>

                            <h2>Quick Actions</h2>

                            <p>
                                Jump straight into your most-used features.
                            </p>
                        </div>
                    </div>

                    <div className="supplier-actions-grid">

                        {quickActions.map((action) => (
                            <Link
                                key={action.title}
                                to={action.to}
                                className="supplier-action-card"
                            >
                                <span className="supplier-action-icon">
                                    {action.icon}
                                </span>

                                <div className="supplier-action-content">
                                    <strong>{action.title}</strong>

                                    <span>{action.description}</span>
                                </div>

                                <span className="supplier-action-arrow">
                                    →
                                </span>
                            </Link>
                        ))}

                    </div>

                </section>

                {/* Recent orders */}
                <section className="supplier-section supplier-orders-section">

                    <div className="supplier-section-heading supplier-orders-heading">

                        <div>
                            <span className="supplier-section-kicker">
                                ORDER MANAGEMENT
                            </span>

                            <h2>Recent Orders</h2>

                            <p>
                                Keep track of the latest orders placed with
                                your business.
                            </p>
                        </div>

                        <div className="supplier-order-heading-actions">

                            <button
                                type="button"
                                className="supplier-refresh-button"
                                onClick={fetchDashboardData}
                            >
                                <span>↻</span>
                                Refresh
                            </button>

                            <Link
                                to="/supplier-orders"
                                className="supplier-view-all-button"
                            >
                                View All Orders
                                <span>→</span>
                            </Link>

                        </div>

                    </div>

                    {dashboard.recent_orders?.length > 0 ? (

                        <div className="supplier-orders-table-wrapper">

                            <table className="supplier-orders-table">

                                <thead>
                                <tr>
                                    <th>ORDER</th>
                                    <th>PURCHASING GROUP</th>
                                    <th>PRODUCTS</th>
                                    <th>AMOUNT</th>
                                    <th>DATE</th>
                                    <th>STATUS</th>
                                </tr>
                                </thead>

                                <tbody>
                                {dashboard.recent_orders.map((order) => (
                                    <tr key={order.id}>

                                        <td>
                                            <strong className="supplier-order-id">
                                                #{order.id}
                                            </strong>
                                        </td>

                                        <td className="supplier-group-name">
                                            {order.group_title || '—'}
                                        </td>

                                        <td>
                                                <span className="supplier-item-count">
                                                    {order.items?.length || 0} items
                                                </span>
                                        </td>

                                        <td className="supplier-order-amount">
                                            {formatCurrency(order.total_amount)}
                                        </td>

                                        <td>
                                            {formatDate(order.created_at)}
                                        </td>

                                        <td>
                                                <span
                                                    className={getStatusClass(
                                                        order.status
                                                    )}
                                                >
                                                    {order.status || 'UNKNOWN'}
                                                </span>
                                        </td>

                                    </tr>
                                ))}
                                </tbody>

                            </table>

                        </div>

                    ) : (

                        <div className="supplier-empty-orders">

                            <div className="supplier-empty-icon">
                                ▤
                            </div>

                            <h3>No orders yet</h3>

                            <p>
                                Orders generated from your purchasing groups
                                will appear here.
                            </p>

                            <Link
                                to="/groups"
                                className="supplier-empty-link"
                            >
                                Explore Purchasing Groups →
                            </Link>

                        </div>

                    )}

                </section>

                {/* Footer */}
                <footer className="supplier-footer">

                    <span>
                        © {new Date().getFullYear()} TradePamoja
                    </span>

                    <span>
                        Powering collective purchasing for small businesses.
                    </span>

                </footer>

            </main>
        </div>
    );
}

export default SupplierDashboard;
