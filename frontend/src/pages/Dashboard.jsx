
import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './TraderDashboard.css';
import Brand from '../components/Brand';

function Icon({ name, size = 20 }) {
    const common = {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
    };

    const icons = {
        dashboard: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-7h6v7" /></>,
        products: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M12 13v9" /><path d="m3 8v9l9 5 9-5V8" /></>,
        suppliers: <><path d="M3 10h18M5 10l2-6h10l2 6M4 10v10h16V10M9 20v-5h6v5" /></>,
        groups: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 5v1" /></>,
        orders: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M12 13v9" /><path d="m3 8v9l9 5 9-5V8" /></>,
        purchases: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 7h6M9 11h6M9 15h4" /></>,
        payments: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" /></>,
        arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
        logout: <><path d="m10 17 5-5-5-5M15 12H3M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
        clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
        package: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M12 13v9" /></>,
    };

    return <svg {...common}>{icons[name] || icons.package}</svg>;
}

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

            <path d="M110 153H145L175 121H220" stroke="#B9E78B" strokeWidth="1.5" />
            <path d="M294 104H326L353 55H385" stroke="#B9E78B" strokeWidth="1.5" />
            <path d="M258 171V205H328" stroke="#B9E78B" strokeWidth="1.5" />

            <circle cx="145" cy="153" r="3" fill="#B9E78B" />
            <circle cx="326" cy="104" r="3" fill="#B9E78B" />
            <circle cx="258" cy="205" r="3" fill="#B9E78B" />

            <rect x="40" y="129" width="47" height="47" rx="12" fill="#D9F19E" />
            <path d="M52 149h23l-3-9H55l-3 9ZM56 149v14h15v-14M62 163v-8h5v8" stroke="#244B37" strokeWidth="1.5" />

            <rect x="220" y="70" width="77" height="77" rx="20" fill="#D9F19E" />
            <path d="m258 88 20 11-20 11-20-11 20-11Z" stroke="#244B37" strokeWidth="2" />
            <path d="m238 99 20 11 20-11M258 110v22" stroke="#244B37" strokeWidth="2" />
            <path d="m238 99v21l20 12 20-12V99" stroke="#244B37" strokeWidth="2" />

            <rect x="353" y="35" width="49" height="49" rx="13" fill="#EEF2E6" />
            <circle cx="378" cy="53" r="5" stroke="#244B37" strokeWidth="1.7" />
            <path d="M367 71v-3a11 11 0 0 1 22 0v3" stroke="#244B37" strokeWidth="1.7" />

            <rect x="300" y="190" width="34" height="34" rx="10" fill="#9BBE8C" />
            <path d="m309 207 5 5 11-12" stroke="#244B37" strokeWidth="2" strokeLinecap="round" />
        </svg>
    );
}

const destinations = [
    { label: 'Dashboard', path: '/dashboard', icon: 'dashboard' },
    { label: 'Explore Products', path: '/products', icon: 'products' },
    { label: 'Suppliers', path: '/suppliers', icon: 'suppliers' },
    { label: 'Purchasing Groups', path: '/groups', icon: 'groups' },
    { label: 'My Groups', path: '/my-groups', icon: 'purchases' },
    { label: 'My Orders', path: '/my-orders', icon: 'orders' },
];

// Permanent marketplace categories.
// These cards are independent of the products currently available.
const categories = [
    {
        value: 'FOOD',
        label: 'Food and Groceries',
        image: '/images/categories/food.jpg',
    },
    {
        value: 'CLOTHING',
        label: 'Clothing',
        image: '/images/categories/clothing.jpg',
    },
    {
        value: 'ELECTRONICS',
        label: 'Electronics',
        image: '/images/categories/electronics.jpg',
    },
    {
        value: 'BEAUTY',
        label: 'Beauty and Cosmetics',
        image: '/images/categories/beauty.jpg',
    },
    {
        value: 'HOUSEHOLD',
        label: 'Household Goods',
        image: '/images/categories/household.jpg',
    },
    {
        value: 'OTHER',
        label: 'Other',
        image: '/images/categories/other.jpg',
    },
];

const metrics = [
    {
        label: 'Active Groups',
        description: 'Your active purchasing groups',
        icon: 'groups',
        dataKey: 'active_groups',
    },
    {
        label: 'My Orders',
        description: 'Your collective purchase orders',
        icon: 'orders',
        dataKey: 'order_count',
    },
    {
        label: 'Total Purchases',
        description: 'Your purchasing contributions',
        icon: 'purchases',
        dataKey: 'total_purchases_display',
    },
    {
        label: 'Pending Payments',
        description: 'Payments awaiting completion',
        icon: 'payments',
        dataKey: 'pending_payments',
    },
];

function formatPrice(price) {
    const amount = Number(price);

    if (!Number.isFinite(amount)) return '0.00';

    return amount.toLocaleString('en-KE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

export default function Dashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [dashboardData, setDashboardData] = useState({
        active_groups: 0,
        order_count: 0,
        total_purchases_display: 'KES 0.00',
        pending_payments: 'KES 0.00',
    });

    const [groups, setGroups] = useState([]);

    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [dashboardError, setDashboardError] = useState('');
    const [marketplaceLoading, setMarketplaceLoading] = useState(true);
    const [marketplaceError, setMarketplaceError] = useState('');

    const [retryCount, setRetryCount] = useState(0);

    // Load the trader's dashboard statistics.
    useEffect(() => {
        let isMounted = true;

        const fetchDashboardData = async () => {
            try {
                setDashboardLoading(true);
                setDashboardError('');

                const response = await api.get('trader/dashboard/');

                if (isMounted) {
                    setDashboardData(response.data);
                }
            } catch (error) {
                console.error('Dashboard statistics error:', error);

                if (isMounted) {
                    setDashboardError(
                        error.response?.data?.detail ||
                        error.response?.data?.error ||
                        'Unable to load dashboard statistics. Please try again.'
                    );
                }
            } finally {
                if (isMounted) {
                    setDashboardLoading(false);
                }
            }
        };

        fetchDashboardData();

        return () => {
            isMounted = false;
        };
    }, [retryCount]);

    // Load purchasing groups for the marketplace section.
    // Categories are now permanent and do not depend on this request.
    useEffect(() => {
        let isMounted = true;

        const fetchMarketplaceData = async () => {
            setMarketplaceLoading(true);
            setMarketplaceError('');

            try {
                const response = await api.get('groups/');

                const data = response.data;

                const groupList = Array.isArray(data)
                    ? data
                    : Array.isArray(data?.results)
                        ? data.results
                        : [];

                if (isMounted) {
                    setGroups(groupList);
                }
            } catch (error) {
                console.error('Marketplace dashboard data error:', error);

                if (isMounted) {
                    setMarketplaceError(
                        'Some marketplace information could not be loaded.'
                    );
                }
            } finally {
                if (isMounted) {
                    setMarketplaceLoading(false);
                }
            }
        };

        fetchMarketplaceData();

        return () => {
            isMounted = false;
        };
    }, []);

    const handleLogout = async () => {
        try {
            await logout();
            navigate('/login');
        } catch (error) {
            console.error('Logout error:', error);
        }
    };

    const trendingGroups = useMemo(() => {
        return groups
            .filter(
                (group) =>
                    String(group.status).toUpperCase() === 'OPEN'
            )
            .sort((a, b) => {
                const dateA = new Date(a.closing_date).getTime();
                const dateB = new Date(b.closing_date).getTime();

                return (
                    (Number.isNaN(dateA) ? Number.MAX_SAFE_INTEGER : dateA) -
                    (Number.isNaN(dateB) ? Number.MAX_SAFE_INTEGER : dateB)
                );
            })
            .slice(0, 3);
    }, [groups]);

    const getGroupProgress = (item) => {
        if (!item) return 0;

        const target = Number(item.target_quantity);
        const collected = Number(item.total_quantity);

        if (!Number.isFinite(target) || target <= 0) return 0;

        return Math.min(
            Math.max((collected / target) * 100, 0),
            100
        );
    };

    return (
        <div className="tp-dashboard d-lg-flex min-vh-100">

            <aside className="tp-sidebar p-3 d-flex flex-column">
                <Brand
                    to="/dashboard"
                    size="compact"
                    className="tp-sidebar-brand"
                />

                <div className="tp-sidebar-label">TRADER PORTAL</div>

                <nav
                    className="tp-navigation"
                    aria-label="Trader portal navigation"
                >
                    {destinations.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            end
                            className={({ isActive }) =>
                                `tp-nav-link ${isActive ? 'active' : ''}`
                            }
                        >
                            {({ isActive }) => (
                                <>
                                    <Icon name={item.icon} size={19} />
                                    <span>{item.label}</span>
                                    {isActive && (
                                        <span className="tp-active-dot" />
                                    )}
                                </>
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

            <main className="tp-main flex-grow-1">

                <header className="tp-header">
                    <div>
                        <span className="tp-header-eyebrow">
                            TRADER PORTAL
                        </span>
                        <h1>Your Dashboard</h1>
                    </div>

                    <div className="tp-user-info">
                        <span className="tp-role">
                            {user?.role || 'TRADER'}
                        </span>
                        <span className="tp-user-email">
                            {user?.email || user?.username || 'Trader account'}
                        </span>
                    </div>
                </header>

                {/* Welcome banner */}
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
                            Discover wholesale products, join other traders
                            and grow your purchasing power.
                        </p>

                        <div className="tp-hero-actions">
                            <Link to="/products" className="tp-primary">
                                Explore Products
                                <Icon name="arrow" size={17} />
                            </Link>

                            <Link to="/groups" className="tp-secondary">
                                Purchasing Groups
                            </Link>
                        </div>
                    </div>

                    <HeroIllustration />
                </section>

                {/* Shop by category */}
                <section className="tp-category-section">
                    <div className="tp-section-heading">
                        <div>
                            <h2>Shop by Category</h2>
                            <p>
                                Find the products your business needs.
                            </p>
                        </div>

                        <Link
                            to="/products"
                            className="tp-section-link"
                        >
                            Browse all products{' '}
                            <Icon name="arrow" size={15} />
                        </Link>
                    </div>

                    <div className="tp-category-grid">
                        {categories.map((category) => (
                            <Link
                                to={`/products?category=${category.value}`}
                                className="tp-category-card"
                                key={category.value}
                                style={{
                                    backgroundImage: `url("${category.image}")`,
                                }}
                                aria-label={`Browse ${category.label} products`}
                            >
                                <span className="tp-category-arrow">
                                    <Icon name="arrow" size={15} />
                                </span>

                                <strong>{category.label}</strong>
                            </Link>
                        ))}
                    </div>
                </section>

                {/* Trading overview */}
                <section className="tp-overview">
                    <div className="tp-section-heading">
                        <div>
                            <h2>Trading Overview</h2>
                            <p>
                                A quick look at your trading activity.
                            </p>
                        </div>

                        <span
                            className={`tp-metric-status ${dashboardError ? 'error' : ''}`}
                        >
                            <span />
                            {dashboardLoading
                                ? 'Loading statistics'
                                : dashboardError
                                    ? 'Metrics unavailable'
                                    : 'Dashboard statistics'}
                        </span>
                    </div>

                    <div className="tp-metric-grid">
                        {metrics.map((metric, index) => (
                            <article
                                className={`tp-metric-card ${index === 3 ? 'tp-metric-highlight' : ''}`}
                                key={metric.dataKey}
                            >
                                <div className="tp-metric-top">
                                    <h3>{metric.label}</h3>

                                    <span className="tp-metric-icon">
                                        <Icon
                                            name={metric.icon}
                                            size={19}
                                        />
                                    </span>
                                </div>

                                <p className="tp-metric-value">
                                    {dashboardLoading
                                        ? '...'
                                        : dashboardError
                                            ? '—'
                                            : dashboardData[metric.dataKey] ?? '—'}
                                </p>

                                <p className="tp-metric-description">
                                    {metric.description}
                                </p>
                            </article>
                        ))}
                    </div>

                    {dashboardError && (
                        <div
                            role="alert"
                            className="tp-dashboard-error"
                        >
                            <span>{dashboardError}</span>

                            <button
                                type="button"
                                onClick={() =>
                                    setRetryCount((count) => count + 1)
                                }
                                disabled={dashboardLoading}
                                className="tp-retry-button"
                            >
                                Try Again
                            </button>
                        </div>
                    )}
                </section>

                {/* Trending group buys */}
                <section className="tp-trending-section">
                    <div className="tp-section-heading">
                        <div>
                            <h2>Trending Group Buys</h2>
                            <p>
                                Join other traders and place your order together.
                            </p>
                        </div>

                        <Link
                            to="/groups"
                            className="tp-section-link"
                        >
                            View purchasing groups{' '}
                            <Icon name="arrow" size={15} />
                        </Link>
                    </div>

                    {marketplaceLoading ? (
                        <div className="tp-marketplace-message">
                            Loading purchasing groups...
                        </div>
                    ) : trendingGroups.length > 0 ? (
                        <div className="tp-trending-grid">
                            {trendingGroups.map((group, index) => {
                                const item = group.group_products?.[0];
                                const progress = getGroupProgress(item);

                                return (
                                    <article
                                        className="tp-trending-card"
                                        key={group.id}
                                    >
                                        <div
                                            className={`tp-trending-art tp-art-${index + 1}`}
                                        >
                                            <span className="tp-open-badge">
                                                OPEN GROUP
                                            </span>
                                            <Icon name="package" size={55} />
                                        </div>

                                        <div className="tp-trending-content">
                                            <div className="tp-trending-group-title">
                                                <span>
                                                    GROUP #{group.id}
                                                </span>
                                                <span>
                                                    {group.group_products?.length || 0} products
                                                </span>
                                            </div>

                                            <h3>
                                                {item?.product_name || group.title}
                                            </h3>

                                            <p className="tp-trending-subtitle">
                                                {group.title}
                                            </p>

                                            <div className="tp-trending-price">
                                                {item
                                                    ? `KES ${formatPrice(item.unit_price)}`
                                                    : 'View group details'}
                                                {item && <small>per unit</small>}
                                            </div>

                                            {item && (
                                                <>
                                                    <div className="tp-progress-track">
                                                        <div
                                                            className="tp-progress-fill"
                                                            style={{
                                                                width: `${progress}%`,
                                                            }}
                                                        />
                                                    </div>

                                                    <div className="tp-progress-label">
                                                        <span>
                                                            {item.total_quantity ?? 0} / {item.target_quantity ?? 0} collected
                                                        </span>
                                                        <strong>
                                                            {progress.toFixed(0)}%
                                                        </strong>
                                                    </div>
                                                </>
                                            )}

                                            <Link
                                                to="/groups"
                                                className="tp-join-group"
                                            >
                                                View &amp; Join Group
                                                <Icon name="arrow" size={16} />
                                            </Link>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="tp-marketplace-empty">
                            <span className="tp-empty-icon">
                                <Icon name="groups" size={27} />
                            </span>
                            <h3>
                                No open group buys at the moment
                            </h3>
                            <p>
                                New purchasing opportunities will appear here
                                when traders create groups.
                            </p>
                            <Link
                                to="/groups"
                                className="tp-empty-link"
                            >
                                Explore Purchasing Groups
                            </Link>
                        </div>
                    )}

                    {marketplaceError && (
                        <p
                            className="tp-marketplace-error"
                            role="status"
                        >
                            {marketplaceError}
                        </p>
                    )}
                </section>

                {/* Getting started */}
                <section className="tp-guide">
                    <div className="tp-guide-heading">
                        <div>
                            <span>YOUR JOURNEY STARTS HERE</span>
                            <h2>Getting Started</h2>
                            <p>
                                Three simple steps to your first collective purchase.
                            </p>
                        </div>
                    </div>

                    <div className="tp-guide-grid">
                        <article className="tp-guide-step">
                            <span className="tp-guide-number">01</span>
                            <h3>Find a Product</h3>
                            <p>
                                Browse the marketplace and choose the products
                                your business needs.
                            </p>
                            <Link to="/products">
                                Explore products{' '}
                                <Icon name="arrow" size={14} />
                            </Link>
                        </article>

                        <article className="tp-guide-step">
                            <span className="tp-guide-number">02</span>
                            <h3>Join a Purchasing Group</h3>
                            <p>
                                Team up with other traders to combine quantities
                                and buying power.
                            </p>
                            <Link to="/groups">
                                Find a group{' '}
                                <Icon name="arrow" size={14} />
                            </Link>
                        </article>

                        <article className="tp-guide-step tp-guide-step-dark">
                            <span className="tp-guide-number">03</span>
                            <h3>Track Your Order</h3>
                            <p>
                                Follow your allocations, payments and collective
                                purchases.
                            </p>
                            <Link to="/my-orders">
                                View my orders{' '}
                                <Icon name="arrow" size={14} />
                            </Link>
                        </article>
                    </div>
                </section>

                <footer className="tp-dashboard-footer">
                    <strong>TradePamoja</strong>
                    <span>Collective buying for traders.</span>
                </footer>

            </main>
        </div>
    );
}
