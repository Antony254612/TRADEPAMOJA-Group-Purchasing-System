
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Home.css';
import Brand from '../components/Brand';

function Home() {
    const { user, logout, isAuthenticated } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const dashboardLink = user?.role === 'SUPPLIER'
        ? '/supplier-dashboard'
        : '/dashboard';

    return (
        <div className="public-home">
            {/* NAVIGATION */}
            <header className="home-navbar">
                <div className="home-nav-inner">
                    <Brand className="home-brand" />

                    <nav className="home-nav-links">
                        <Link to="/products">Explore Products</Link>
                        <Link to="/suppliers">Suppliers</Link>

                        {isAuthenticated ? (
                            <>
                                <Link
                                    to={dashboardLink}
                                    className="home-nav-login"
                                >
                                    My Dashboard
                                </Link>
                                <button
                                    type="button"
                                    className="home-nav-register"
                                    onClick={handleLogout}
                                >
                                    Log Out
                                </button>
                            </>
                        ) : (
                            <>
                                <Link
                                    to="/login"
                                    className="home-nav-login"
                                >
                                    Login
                                </Link>
                                <Link
                                    to="/register"
                                    className="home-nav-register"
                                >
                                    Get Started
                                </Link>
                            </>
                        )}
                    </nav>
                </div>
            </header>

            <main>
                {/* HERO SECTION */}
                <section className="home-hero">
                    <div className="home-container home-hero-grid">
                        <div className="home-hero-content">
                            <div className="home-eyebrow">
                                <span></span>
                                THE POWER OF BUYING TOGETHER
                            </div>

                            <h1>
                                Buy Together.
                                <span> Save More.</span>
                                Grow Together.
                            </h1>

                            <p className="home-hero-description">
                                TradePamoja empowers small-scale traders
                                to combine their purchasing power, access
                                better wholesale opportunities and reduce
                                the cost of doing business.
                            </p>

                            {isAuthenticated ? (
                                <div className="home-hero-actions">
                                    <Link
                                        to="/products"
                                        className="home-btn home-btn-primary"
                                    >
                                        Explore Products
                                        <i className="bi bi-arrow-right"></i>
                                    </Link>
                                    <Link
                                        to={dashboardLink}
                                        className="home-btn home-btn-outline"
                                    >
                                        My Dashboard
                                    </Link>
                                </div>
                            ) : (
                                <div className="home-hero-actions">
                                    <Link
                                        to="/products"
                                        className="home-btn home-btn-primary"
                                    >
                                        Explore Products
                                        <i className="bi bi-arrow-right"></i>
                                    </Link>
                                    <Link
                                        to="/register"
                                        className="home-btn home-btn-outline"
                                    >
                                        Join TradePamoja
                                    </Link>
                                </div>
                            )}

                            <div className="home-trust-note">
                                <i className="bi bi-check-circle-fill"></i>
                                Built to support small businesses and
                                independent traders.
                            </div>
                        </div>

                        {/* HERO VISUAL */}
                        <div className="home-hero-visual">
                            <div className="home-visual-decoration home-decoration-one"></div>
                            <div className="home-visual-decoration home-decoration-two"></div>

                            <div className="home-order-card">
                                <div className="home-order-top">
                                    <div>
                                        <span className="home-card-label">
                                            COLLECTIVE PURCHASING
                                        </span>
                                        <h3>One Group. One Order.</h3>
                                    </div>
                                    <span className="home-order-icon">
                                        <i className="bi bi-bag-check-fill"></i>
                                    </span>
                                </div>

                                <div className="home-order-products">
                                    <div className="home-product-row">
                                        <div className="home-product-icon maize">
                                            <i className="bi bi-basket-fill"></i>
                                        </div>
                                        <div className="home-product-info">
                                            <strong>Maize Flour</strong>
                                            <span>Wholesale supplies</span>
                                        </div>
                                        <strong>× 20</strong>
                                    </div>

                                    <div className="home-product-row">
                                        <div className="home-product-icon rice">
                                            <i className="bi bi-box-seam-fill"></i>
                                        </div>
                                        <div className="home-product-info">
                                            <strong>Mwea Rice</strong>
                                            <span>Wholesale supplies</span>
                                        </div>
                                        <strong>× 15</strong>
                                    </div>

                                    <div className="home-product-row">
                                        <div className="home-product-icon goods">
                                            <i className="bi bi-cart-fill"></i>
                                        </div>
                                        <div className="home-product-info">
                                            <strong>Other essentials</strong>
                                            <span>More group selections</span>
                                        </div>
                                        <strong>+ More</strong>
                                    </div>
                                </div>

                                <div className="home-order-summary">
                                    <div>
                                        <span>Purchasing power</span>
                                        <strong>Stronger together</strong>
                                    </div>
                                    <span className="home-summary-check">
                                        <i className="bi bi-check-lg"></i>
                                    </span>
                                </div>

                                <div className="home-floating-tag">
                                    <i className="bi bi-people-fill"></i>
                                    Traders working together
                                </div>
                            </div>

                            <div className="home-visual-caption">
                                <span className="home-caption-dot"></span>
                                Collective buying made simple
                            </div>
                        </div>
                    </div>
                </section>

                {/* INTRODUCTION STRIP */}
                <section className="home-intro-strip">
                    <div className="home-container home-intro-content">
                        <div>
                            <span className="home-section-kicker">
                                A SMARTER WAY TO SOURCE
                            </span>
                            <h2>Small traders deserve big opportunities.</h2>
                        </div>
                        <p>
                            TradePamoja brings traders and suppliers together
                            through a shared purchasing platform designed to
                            make wholesale buying more accessible.
                        </p>
                    </div>
                </section>

                {/* HOW IT WORKS */}
                <section className="home-how-section">
                    <div className="home-container">
                        <div className="home-section-heading">
                            <span className="home-section-kicker">
                                SIMPLE. COLLABORATIVE. EFFECTIVE.
                            </span>
                            <h2>How TradePamoja works</h2>
                            <p>
                                A straightforward process that turns individual
                                purchasing needs into collective buying power.
                            </p>
                        </div>

                        <div className="home-steps-grid">
                            <article className="home-step-card">
                                <span className="home-step-number">01</span>
                                <div className="home-step-icon">
                                    <i className="bi bi-search"></i>
                                </div>
                                <h3>Explore Products</h3>
                                <p>
                                    Discover available products, suppliers
                                    and purchasing opportunities on the platform.
                                </p>
                            </article>

                            <article className="home-step-card">
                                <span className="home-step-number">02</span>
                                <div className="home-step-icon">
                                    <i className="bi bi-people"></i>
                                </div>
                                <h3>Join a Group</h3>
                                <p>
                                    Join a purchasing group and select the
                                    products and quantities your business needs.
                                </p>
                            </article>

                            <article className="home-step-card">
                                <span className="home-step-number">03</span>
                                <div className="home-step-icon">
                                    <i className="bi bi-box-seam"></i>
                                </div>
                                <h3>Purchase Together</h3>
                                <p>
                                    Group selections are consolidated into
                                    an order for the supplier to review.
                                </p>
                            </article>

                            <article className="home-step-card">
                                <span className="home-step-number">04</span>
                                <div className="home-step-icon">
                                    <i className="bi bi-wallet2"></i>
                                </div>
                                <h3>Manage Payments</h3>
                                <p>
                                    Track your allocated order costs and
                                    manage payments conveniently through M-Pesa.
                                </p>
                            </article>
                        </div>
                    </div>
                </section>

                {/* BENEFITS */}
                <section className="home-benefits-section">
                    <div className="home-container">
                        <div className="home-section-heading">
                            <span className="home-section-kicker">
                                WHY TRADEPAMOJA?
                            </span>
                            <h2>More than just a marketplace.</h2>
                            <p>
                                We are building a collaborative purchasing
                                experience that helps businesses work smarter.
                            </p>
                        </div>

                        <div className="home-benefits-grid">
                            <article className="home-benefit-card">
                                <i className="bi bi-graph-down-arrow"></i>
                                <h3>Reduce Purchasing Costs</h3>
                                <p>
                                    Combine demand with other traders and
                                    pursue better wholesale purchasing opportunities.
                                </p>
                            </article>

                            <article className="home-benefit-card">
                                <i className="bi bi-diagram-3"></i>
                                <h3>Collective Buying Power</h3>
                                <p>
                                    Work with other small businesses to
                                    consolidate orders and meet supplier
                                    minimum quantities.
                                </p>
                            </article>

                            <article className="home-benefit-card">
                                <i className="bi bi-truck"></i>
                                <h3>Supplier Connections</h3>
                                <p>
                                    Discover suppliers and access a more
                                    organized purchasing process.
                                </p>
                            </article>

                            <article className="home-benefit-card">
                                <i className="bi bi-receipt"></i>
                                <h3>Transparent Order Tracking</h3>
                                <p>
                                    Follow group orders, individual allocations
                                    and payment progress in one place.
                                </p>
                            </article>
                        </div>
                    </div>
                </section>

                {/* TRADERS AND SUPPLIERS */}
                <section className="home-audience-section">
                    <div className="home-container home-audience-grid">
                        <div className="home-audience-card trader-audience">
                            <span className="home-audience-icon">
                                <i className="bi bi-shop"></i>
                            </span>
                            <span className="home-section-kicker">
                                FOR SMALL-SCALE TRADERS
                            </span>
                            <h2>Make your purchasing power count.</h2>
                            <p>
                                Find products, connect with other traders,
                                join group purchases and manage your individual
                                order allocations.
                            </p>
                            <Link to="/register">
                                Register as a trader
                                <i className="bi bi-arrow-right"></i>
                            </Link>
                        </div>

                        <div className="home-audience-card supplier-audience">
                            <span className="home-audience-icon">
                                <i className="bi bi-building"></i>
                            </span>
                            <span className="home-section-kicker">
                                FOR SUPPLIERS
                            </span>
                            <h2>Reach more customers through collective demand.</h2>
                            <p>
                                Showcase your products, receive consolidated
                                purchasing orders and manage orders from
                                participating traders.
                            </p>
                            <Link to="/register">
                                Register as a supplier
                                <i className="bi bi-arrow-right"></i>
                            </Link>
                        </div>
                    </div>
                </section>

                {/* CALL TO ACTION */}
                <section className="home-cta-section">
                    <div className="home-container home-cta-content">
                        <span>YOUR BUSINESS. YOUR COMMUNITY. YOUR GROWTH.</span>
                        <h2>Let's make buying better, together.</h2>
                        <p>
                            Join TradePamoja and become part of a smarter,
                            more collaborative way of purchasing.
                        </p>
                        <div className="home-cta-actions">
                            <Link
                                to="/register"
                                className="home-btn home-btn-light"
                            >
                                Create Your Account
                                <i className="bi bi-arrow-right"></i>
                            </Link>
                            <Link
                                to="/products"
                                className="home-btn home-btn-cta-outline"
                            >
                                Explore Products
                            </Link>
                        </div>
                    </div>
                </section>
            </main>

            {/* FOOTER */}
            <footer className="home-footer">
                <div className="home-container">
                    <div className="home-footer-main">
                        <div className="home-footer-brand">
                            <Brand className="home-brand" />
                            <p>
                                Empowering small businesses through
                                collective purchasing.
                            </p>
                        </div>

                        <div className="home-footer-column">
                            <h4>Explore</h4>
                            <Link to="/products">Products</Link>
                            <Link to="/suppliers">Suppliers</Link>
                            <Link to="/login">Login</Link>
                        </div>

                        <div className="home-footer-column">
                            <h4>Get Started</h4>
                            <Link to="/register">Create Account</Link>
                            <Link to="/register">Join as a Trader</Link>
                            <Link to="/register">Join as a Supplier</Link>
                        </div>
                    </div>

                    <div className="home-footer-bottom">
                        <span>
                            © {new Date().getFullYear()} TradePamoja.
                            All rights reserved.
                        </span>
                        <span>Buy Together. Save More. Grow Together.</span>
                    </div>
                </div>
            </footer>
        </div>
    );
}

export default Home;
