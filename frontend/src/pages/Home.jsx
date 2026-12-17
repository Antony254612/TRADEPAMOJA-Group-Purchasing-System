
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Brand from '../components/Brand';
import './Home.css';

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
            <header className="home-navbar">
                <div className="home-nav-inner">
                    <Brand className="home-brand" />

                    <nav className="home-nav-links">
                        <Link to="/products">Products</Link>
                        <Link to="/suppliers">Suppliers</Link>
                        <Link to="/#how-it-works">How it works</Link>

                        {isAuthenticated ? (
                            <>
                                <Link to={dashboardLink} className="home-nav-login">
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
                                <Link to="/login" className="home-nav-login">
                                    Login
                                </Link>
                                <Link to="/register" className="home-nav-register">
                                    Get Started <span>↗</span>
                                </Link>
                            </>
                        )}
                    </nav>
                </div>
            </header>

            <main>
                {/* HERO */}
                <section className="home-hero">
                    <div className="home-container home-hero-grid">
                        <div className="home-hero-content">
                            <div className="home-eyebrow">
                                <span />
                                A SMARTER WAY TO BUY
                            </div>

                            <h1>
                                Big buying power.
                                <span>Shared by all.</span>
                            </h1>

                            <p className="home-hero-description">
                                Small businesses shouldn't have to buy alone.
                                TradePamoja brings traders together to combine
                                their orders, access wholesale opportunities
                                and make every purchase count.
                            </p>

                            <div className="home-hero-actions">
                                <Link
                                    to={isAuthenticated ? '/products' : '/register'}
                                    className="home-btn home-btn-primary"
                                >
                                    {isAuthenticated ? 'Explore Products' : 'Start Buying Together'}
                                    <span>↗</span>
                                </Link>

                                <Link
                                    to="/products"
                                    className="home-btn home-btn-outline"
                                >
                                    Explore Products
                                </Link>
                            </div>

                            <div className="home-trust-note">
                                <i className="bi bi-check-circle-fill" />
                                Built for independent traders and growing businesses.
                            </div>
                        </div>

                        <div className="home-hero-visual">
                            <div className="home-visual-orbit orbit-one" />
                            <div className="home-visual-orbit orbit-two" />

                            <div className="home-visual-label">
                                <span /> THE POWER OF TOGETHER
                            </div>

                            <div className="home-order-card">
                                <div className="home-order-top">
                                    <div>
                                        <span className="home-card-label">
                                            A SHARED PURCHASE
                                        </span>
                                        <h3>One group. More buying power.</h3>
                                    </div>
                                    <span className="home-order-icon">
                                        <i className="bi bi-bag-check-fill" />
                                    </span>
                                </div>

                                <div className="home-order-products">
                                    <div className="home-product-row">
                                        <div className="home-product-icon maize">
                                            <i className="bi bi-basket-fill" />
                                        </div>
                                        <div className="home-product-info">
                                            <strong>Maize Flour</strong>
                                            <span>Wholesale supplies</span>
                                        </div>
                                        <strong>× 20</strong>
                                    </div>

                                    <div className="home-product-row">
                                        <div className="home-product-icon rice">
                                            <i className="bi bi-box-seam-fill" />
                                        </div>
                                        <div className="home-product-info">
                                            <strong>Mwea Rice</strong>
                                            <span>Wholesale supplies</span>
                                        </div>
                                        <strong>× 15</strong>
                                    </div>

                                    <div className="home-product-row">
                                        <div className="home-product-icon goods">
                                            <i className="bi bi-cart-fill" />
                                        </div>
                                        <div className="home-product-info">
                                            <strong>More essentials</strong>
                                            <span>Multiple product selections</span>
                                        </div>
                                        <strong>+ More</strong>
                                    </div>
                                </div>

                                <div className="home-order-summary">
                                    <div>
                                        <span>Collective purchasing</span>
                                        <strong>Stronger together.</strong>
                                    </div>
                                    <span className="home-summary-check">
                                        <i className="bi bi-check-lg" />
                                    </span>
                                </div>
                            </div>

                            <div className="home-floating-tag">
                                <i className="bi bi-people-fill" />
                                <span>Many traders. One shared order.</span>
                            </div>

                            <div className="home-visual-caption">
                                COLLECTIVE BUYING, MADE SIMPLE
                            </div>
                        </div>
                    </div>
                </section>

                {/* INTRODUCTION */}
                <section className="home-intro-strip">
                    <div className="home-container home-intro-content">
                        <div>
                            <span className="home-section-kicker">
                                THE IDEA BEHIND TRADEPAMOJA
                            </span>
                            <h2>
                                Small traders deserve access to bigger
                                opportunities.
                            </h2>
                        </div>
                        <p>
                            Individual purchasing can make it difficult for
                            small businesses to access wholesale quantities.
                            By bringing demand together, TradePamoja makes
                            collaborative purchasing more accessible and organized.
                        </p>
                    </div>
                </section>

                {/* HOW IT WORKS */}
                <section className="home-how-section" id="how-it-works">
                    <div className="home-container">
                        <div className="home-section-heading">
                            <span className="home-section-kicker">
                                FOUR STEPS. ONE SMARTER APPROACH.
                            </span>
                            <h2>Buying together is simple.</h2>
                            <p>
                                From discovering products to managing your
                                payment, the process is organized in one place.
                            </p>
                        </div>

                        <div className="home-steps-grid">
                            <article className="home-step-card">
                                <span className="home-step-number">01</span>
                                <div className="home-step-icon">
                                    <i className="bi bi-search" />
                                </div>
                                <h3>Discover</h3>
                                <p>
                                    Explore available products and discover
                                    suppliers offering wholesale purchasing
                                    opportunities.
                                </p>
                            </article>

                            <article className="home-step-card">
                                <span className="home-step-number">02</span>
                                <div className="home-step-icon">
                                    <i className="bi bi-people" />
                                </div>
                                <h3>Join a group</h3>
                                <p>
                                    Join a purchasing group and select the
                                    products and quantities your business needs.
                                </p>
                            </article>

                            <article className="home-step-card">
                                <span className="home-step-number">03</span>
                                <div className="home-step-icon">
                                    <i className="bi bi-box-seam" />
                                </div>
                                <h3>Order together</h3>
                                <p>
                                    Individual selections are consolidated into
                                    a group order for the supplier to review.
                                </p>
                            </article>

                            <article className="home-step-card">
                                <span className="home-step-number">04</span>
                                <div className="home-step-icon">
                                    <i className="bi bi-wallet2" />
                                </div>
                                <h3>Manage payments</h3>
                                <p>
                                    Track your order allocation and manage
                                    payments conveniently through M-Pesa.
                                </p>
                            </article>
                        </div>
                    </div>
                </section>

                {/* BENEFITS */}
                <section className="home-benefits-section">
                    <div className="home-container home-benefits-layout">
                        <div className="home-benefits-intro">
                            <span className="home-section-kicker">
                                WHY TRADEPAMOJA
                            </span>
                            <h2>
                                A better way to approach wholesale buying.
                            </h2>
                            <p>
                                TradePamoja is designed to make collaboration
                                practical for the everyday trader.
                            </p>
                            <Link to="/register" className="home-text-link">
                                Become part of the community <span>↗</span>
                            </Link>
                        </div>

                        <div className="home-benefits-grid">
                            <article className="home-benefit-card">
                                <span className="home-benefit-number">01</span>
                                <i className="bi bi-graph-down-arrow" />
                                <h3>Better buying opportunities</h3>
                                <p>
                                    Combine purchasing needs and pursue
                                    wholesale opportunities with other traders.
                                </p>
                            </article>

                            <article className="home-benefit-card">
                                <span className="home-benefit-number">02</span>
                                <i className="bi bi-diagram-3" />
                                <h3>Collective purchasing</h3>
                                <p>
                                    Work together to consolidate demand and
                                    meet supplier minimum order quantities.
                                </p>
                            </article>

                            <article className="home-benefit-card">
                                <span className="home-benefit-number">03</span>
                                <i className="bi bi-truck" />
                                <h3>Supplier connections</h3>
                                <p>
                                    Discover suppliers and participate in a
                                    more organized purchasing process.
                                </p>
                            </article>

                            <article className="home-benefit-card">
                                <span className="home-benefit-number">04</span>
                                <i className="bi bi-receipt" />
                                <h3>Order transparency</h3>
                                <p>
                                    Follow group orders, individual allocations
                                    and payment progress in one place.
                                </p>
                            </article>
                        </div>
                    </div>
                </section>

                {/* AUDIENCES */}
                <section className="home-audience-section">
                    <div className="home-container">
                        <div className="home-section-heading">
                            <span className="home-section-kicker">
                                ONE PLATFORM. TWO SIDES OF OPPORTUNITY.
                            </span>
                            <h2>Built for traders and suppliers.</h2>
                        </div>

                        <div className="home-audience-grid">
                            <article className="home-audience-card trader-audience">
                                <span className="home-audience-icon">
                                    <i className="bi bi-shop" />
                                </span>
                                <span className="home-section-kicker">
                                    FOR SMALL-SCALE TRADERS
                                </span>
                                <h2>Make your purchasing power count.</h2>
                                <p>
                                    Discover products, connect with other
                                    traders, join group purchases and manage
                                    your individual order allocations.
                                </p>
                                <Link to="/register">
                                    Join as a trader <span>↗</span>
                                </Link>
                            </article>

                            <article className="home-audience-card supplier-audience">
                                <span className="home-audience-icon">
                                    <i className="bi bi-building" />
                                </span>
                                <span className="home-section-kicker">
                                    FOR SUPPLIERS
                                </span>
                                <h2>Connect with collective demand.</h2>
                                <p>
                                    Showcase your products, receive consolidated
                                    purchasing orders and manage orders from
                                    participating traders.
                                </p>
                                <Link to="/register">
                                    Join as a supplier <span>↗</span>
                                </Link>
                            </article>
                        </div>
                    </div>
                </section>

                {/* CTA */}
                <section className="home-cta-section">
                    <div className="home-container home-cta-content">
                        <span>YOUR BUSINESS. YOUR COMMUNITY. YOUR GROWTH.</span>
                        <h2>Better buying begins together.</h2>
                        <p>
                            Join a growing movement towards more collaborative
                            and organized wholesale purchasing.
                        </p>

                        <div className="home-cta-actions">
                            <Link to="/register" className="home-btn home-btn-light">
                                Create Your Account <span>↗</span>
                            </Link>
                            <Link to="/products" className="home-btn home-btn-cta-outline">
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
                                Bringing traders together through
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
                            <h4>Get started</h4>
                            <Link to="/register">Create account</Link>
                            <Link to="/register">Join as a trader</Link>
                            <Link to="/register">Join as a supplier</Link>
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
