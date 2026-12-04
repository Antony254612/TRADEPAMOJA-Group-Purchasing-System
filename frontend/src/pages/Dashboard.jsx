
import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

import './TraderDashboard.css';

// Reusable dashboard icons
function Icon({ name, size = 20 }) {
    const common = {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
    };

    const icons = {
        logo: (
            <>
                <path d="M10 13.5 14 9.5a3 3 0 0 1 4.2 4.2l-5 5a3 3 0 0 1-4.2 0" />
                <path d="m14 10.5-4 4a3 3 0 0 1-4.2-4.2l5-5a3 3 0 0 1 4.2 0" />
            </>
        ),
        dashboard: (
            <>
                <path d="m3 10 9-7 9 7" />
                <path d="M5 9v11h14V9" />
                <path d="M9 20v-7h6v7" />
            </>
        ),
        products: (
            <>
                <path d="m12 3 9 5-9 5-9-5 9-5Z" />
                <path d="m3 8 9 5 9-5" />
                <path d="M12 13v9" />
                <path d="m3 8v9l9 5 9-5V8" />
            </>
        ),
        suppliers: (
            <>
                <path d="M3 10h18" />
                <path d="m5 10 2-6h10l2 6" />
                <path d="M4 10v10h16V10" />
                <path d="M9 20v-5h6v5" />
                <path d="M8 13v1M12 13v1M16 13v1" />
            </>
        ),
        groups: (
            <>
                <circle cx="9" cy="8" r="3" />
                <path d="M3 20v-1a6 6 0 0 1 12 0v1" />
                <path d="M16 5.5a3 3 0 0 1 0 5.8" />
                <path d="M18 14a5 5 0 0 1 3 5v1" />
            </>
        ),
        logout: (
            <>
                <path d="M10 17l5-5-5-5" />
                <path d="M15 12H3" />
                <path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
            </>
        ),
        orders: (
            <>
                <path d="m12 3 9 5-9 5-9-5 9-5Z" />
                <path d="m3 8 9 5 9-5" />
                <path d="M12 13v9" />
                <path d="m3 8v9l9 5 9-5V8" />
            </>
        ),
        purchases: (
            <>
                <rect x="5" y="3" width="14" height="18" rx="2" />
                <path d="M9 7h6M9 11h6M9 15h4" />
                <path d="m8 3 1 2M16 3l-1 2" />
            </>
        ),
        payments: (
            <>
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="M3 10h18" />
                <path d="M7 15h4" />
            </>
        ),
        arrow: (
            <>
                <path d="M5 12h14" />
                <path d="m13 6 6 6-6 6" />
            </>
        ),
    };

    return <svg {...common}>{icons[name] || icons.products}</svg>;
}

// Decorative collective purchasing illustration
function HeroIllustration() {
    return (
        <svg
            className="tp-hero-illustration"
            viewBox="0 0 440 250"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
        >
            <circle cx="258" cy="125" r="116" stroke="#71977C" strokeOpacity=".35" />
            <circle cx="258" cy="125" r="91" stroke="#71977C" strokeOpacity=".5" />
            <circle cx="258" cy="125" r="67" stroke="#71977C" strokeOpacity=".45" />

            <path
                d="M110 153H145L175 121H220"
                stroke="#B9E78B"
                strokeWidth="1.5"
            />
            <path
                d="M294 104H326L353 55H385"
                stroke="#B9E78B"
                strokeWidth="1.5"
            />
            <path
                d="M258 171V205H328"
                stroke="#B9E78B"
                strokeWidth="1.5"
            />

            <circle cx="145" cy="153" r="3" fill="#B9E78B" />
            <circle cx="175" cy="121" r="3" fill="#B9E78B" />
            <circle cx="326" cy="104" r="3" fill="#B9E78B" />
            <circle cx="258" cy="205" r="3" fill="#B9E78B" />
            <circle cx="328" cy="205" r="3" fill="#B9E78B" />

            <circle cx="173" cy="31" r="2" fill="#F0B99A" />
            <circle cx="92" cy="75" r="1.5" fill="#B9E78B" />
            <circle cx="387" cy="162" r="1.5" fill="#B9E78B" />

            <path d="M127 43v12m-6-6h12" stroke="#B9E78B" strokeWidth="1.5" />
            <path d="M385 159v12m-6-6h12" stroke="#B9E78B" strokeWidth="1.5" />

            {/* Supplier building */}
            <rect x="40" y="129" width="47" height="47" rx="12" fill="#F2B99B" />
            <path d="M52 149h23l-3-9H55l-3 9Z" stroke="#6B4637" strokeWidth="1.5" />
            <path d="M56 149v14h15v-14M62 163v-8h5v8" stroke="#6B4637" strokeWidth="1.5" />

            {/* Main product box */}
            <rect x="220" y="70" width="77" height="77" rx="20" fill="#D9F19E" />
            <path d="m258 88 20 11-20 11-20-11 20-11Z" stroke="#244B37" strokeWidth="2" />
            <path d="m238 99 20 11 20-11M258 110v22" stroke="#244B37" strokeWidth="2" />
            <path d="m238 99v21l20 12 20-12V99" stroke="#244B37" strokeWidth="2" />

            {/* Trader icon */}
            <rect x="353" y="35" width="49" height="49" rx="13" fill="#EEF2E6" />
            <circle cx="378" cy="53" r="5" stroke="#244B37" strokeWidth="1.7" />
            <path
                d="M367 71v-3a11 11 0 0 1 22 0v3M389 51a5 5 0 0 1 0 10M393 63a9 9 0 0 1 4 8"
                stroke="#244B37"
                strokeWidth="1.7"
            />

            {/* Completed order */}
            <rect x="300" y="190" width="34" height="34" rx="10" fill="#9BBE8C" />
            <path
                d="m309 207 5 5 11-12"
                stroke="#244B37"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

const destinations = [
    { label: 'Dashboard', path: '/dashboard', icon: 'dashboard' },
    { label: 'Explore Products', path: '/products', icon: 'products' },
    { label: 'Suppliers', path: '/suppliers', icon: 'suppliers' },
    { label: 'Purchasing Groups', path: '/groups', icon: 'groups' },
];

const metrics = [
    {
        label: 'Active Groups',
        description: 'Your active purchasing groups',
        icon: 'groups',
        colour: 'green',
    },
    {
        label: 'My Orders',
        description: 'Your collective purchase orders',
        icon: 'orders',
        colour: 'sage',
    },
    {
        label: 'Total Purchases',
        description: 'Your purchasing contributions',
        icon: 'purchases',
        colour: 'cream',
    },
    {
        label: 'Pending Payments',
        description: 'Payments awaiting completion',
        icon: 'payments',
        colour: 'peach',
    },
];

export default function Dashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    // Dashboard statistics
    const [dashboardData, setDashboardData] = useState({
        active_groups: 0,
        order_count: 0,
        total_purchases_display: 'KES 0.00',
        pending_payments: 'KES 0.00',
    });

    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [dashboardError, setDashboardError] = useState('');

    // Fetch dashboard statistics from Django
    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                setDashboardLoading(true);
                setDashboardError('');

                const response = await api.get('trader/dashboard/');

                setDashboardData(response.data);
            } catch (error) {
                console.error('Dashboard statistics error:', error);

                setDashboardError(
                    error.response?.data?.detail ||
                    error.response?.data?.error ||
                    'Unable to load dashboard statistics.'
                );
            } finally {
                setDashboardLoading(false);
            }
        };

        fetchDashboardData();
    }, []);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <div className="tp-dashboard d-lg-flex min-vh-100">

            {/* Sidebar */}
            <aside className="tp-sidebar p-3 d-flex flex-column">

                <Link to="/dashboard" className="tp-brand">
                    <span className="tp-brand-icon">
                        <Icon name="logo" size={22} />
                    </span>
                    <span>TradePamoja</span>
                </Link>

                <div className="tp-sidebar-label">
                    TRADER PORTAL
                </div>

                <nav className="tp-navigation" aria-label="Trader portal">
                    {destinations.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            end
                            className={({ isActive }) =>
                                `tp-nav-link ${isActive ? 'active' : ''}`
                            }
                        >
                            <Icon name={item.icon} size={19} />
                            <span>{item.label}</span>
                            {item.path === '/dashboard' && (
                                <span className="tp-active-dot" />
                            )}
                        </NavLink>
                    ))}
                </nav>

                <div className="tp-sidebar-bottom">
                    <button
                        type="button"
                        className="tp-logout"
                        onClick={handleLogout}
                    >
                        <Icon name="logout" size={19} />
                        <span>Log Out</span>
                    </button>
                </div>

            </aside>

            {/* Main dashboard */}
            <main className="tp-main flex-grow-1">

                {/* Header */}
                <header className="tp-header">
                    <h1>Trader Dashboard</h1>

                    <div className="tp-user-info">
                        <span className="tp-role">
                            {user?.role || 'TRADER'}
                        </span>
                        <span className="tp-user-email">
                            {user?.email}
                        </span>
                    </div>
                </header>

                {/* Hero banner */}
                <section className="tp-hero">

                    <div className="tp-hero-content">

                        <span className="tp-eyebrow">
                            <span className="tp-eyebrow-dot" />
                            COLLECTIVE BUYING
                        </span>

                        <h2>
                            Welcome back,{' '}
                            {user?.first_name || user?.username || 'Trader'}!
                        </h2>

                        <p>
                            Find products and buy together with other traders.
                        </p>

                        <Link to="/products" className="tp-primary">
                            Explore Products
                            <Icon name="arrow" size={17} />
                        </Link>

                    </div>

                    <HeroIllustration />

                </section>

                {/* Trading overview */}
                <section className="tp-overview">

                    <div className="tp-section-heading">
                        <h2>Trading overview</h2>

                        <span className="tp-metric-status">
                            <span />
                            {dashboardLoading
                                ? 'Loading statistics...'
                                : dashboardError
                                    ? 'Statistics unavailable'
                                    : 'Live statistics'}
                        </span>
                    </div>

                    <div className="tp-metric-grid">

                        {metrics.map((metric) => (
                            <article className="tp-metric-card" key={metric.label}>

                                <div className="tp-metric-top">
                                    <h3>{metric.label}</h3>

                                    <span className={`tp-metric-icon ${metric.colour}`}>
                                        <Icon name={metric.icon} size={19} />
                                    </span>
                                </div>

                                <p className="tp-metric-value">
                                    {dashboardLoading
                                        ? '...'
                                        : dashboardError
                                            ? '—'
                                            : metric.label === 'Active Groups'
                                                ? dashboardData.active_groups
                                                : metric.label === 'My Orders'
                                                    ? dashboardData.order_count
                                                    : metric.label === 'Total Purchases'
                                                        ? dashboardData.total_purchases_display
                                                        : dashboardData.pending_payments}
                                </p>

                                <p className="tp-metric-description">
                                    {metric.description}
                                </p>

                            </article>
                        ))}

                    </div>

                    {dashboardError && (
                        <p role="alert" className="tp-dashboard-error">
                            {dashboardError}
                        </p>
                    )}

                </section>

                {/* Quick actions and getting started */}
                <div className="tp-bottom-grid">

                    {/* Quick actions */}
                    <section className="tp-panel">

                        <h2>Quick Actions</h2>
                        <p className="tp-panel-subtitle">
                            Jump back into the marketplace.
                        </p>

                        <div className="tp-action-list">

                            <Link to="/products" className="tp-action">
                                <span className="tp-action-icon green">
                                    <Icon name="products" size={19} />
                                </span>

                                <span className="tp-action-text">
                                    <strong>Explore Products</strong>
                                    <small>Browse the marketplace for products.</small>
                                </span>

                                <Icon name="arrow" size={18} />
                            </Link>

                            <Link to="/groups" className="tp-action">
                                <span className="tp-action-icon sage">
                                    <Icon name="groups" size={19} />
                                </span>

                                <span className="tp-action-text">
                                    <strong>View Purchasing Groups</strong>
                                    <small>Find groups you can buy with.</small>
                                </span>

                                <Icon name="arrow" size={18} />
                            </Link>

                            <Link to="/suppliers" className="tp-action">
                                <span className="tp-action-icon peach">
                                    <Icon name="suppliers" size={19} />
                                </span>

                                <span className="tp-action-text">
                                    <strong>Find Suppliers</strong>
                                    <small>See who supplies the products you need.</small>
                                </span>

                                <Icon name="arrow" size={18} />
                            </Link>

                        </div>

                    </section>

                    {/* Getting started */}
                    <section className="tp-panel tp-guide">

                        <h2>Getting Started</h2>
                        <p className="tp-panel-subtitle">
                            How to place your first group order.
                        </p>

                        <div className="tp-guide-list">

                            <div className="tp-guide-step">
                                <span>01</span>
                                <div>
                                    <strong>Find a product</strong>
                                    <small>Browse the catalog and choose what you need.</small>
                                </div>
                            </div>

                            <div className="tp-guide-step">
                                <span>02</span>
                                <div>
                                    <strong>Join a purchasing group</strong>
                                    <small>Team up with other traders to place an order.</small>
                                </div>
                            </div>

                            <div className="tp-guide-step">
                                <span>03</span>
                                <div>
                                    <strong>Track your order</strong>
                                    <small>Use My Orders to follow the purchase.</small>
                                </div>
                            </div>

                        </div>

                    </section>

                </div>

            </main>

        </div>
    );
}
