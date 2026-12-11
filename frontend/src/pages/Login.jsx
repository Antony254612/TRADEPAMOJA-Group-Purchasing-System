
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Brand from '../components/Brand';
import './Login.css';

function Login() {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [formData, setFormData] = useState({
        username: '',
        password: '',
    });

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (event) => {
        const { name, value } = event.target;

        setFormData((previousData) => ({
            ...previousData,
            [name]: value,
        }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError('');
        setLoading(true);

        try {
            const loggedInUser = await login(
                formData.username,
                formData.password
            );

            if (loggedInUser.role === 'SUPPLIER') {
                navigate('/supplier-dashboard');
            } else {
                navigate('/dashboard');
            }
        } catch (err) {
            console.error('Login error:', err);

            const responseData = err.response?.data;

            if (responseData?.detail) {
                setError(responseData.detail);
            } else {
                setError('Invalid username or password. Please try again.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="login-page">
            <div className="login-topbar">
                <Brand to="/" size="normal" />
                <Link to="/" className="login-home-link">
                    Back to home
                </Link>
            </div>

            <div className="login-main">
                <section className="login-panel">
                    <div className="login-heading">
                        <span className="login-eyebrow">
                            YOUR TRADING COMMUNITY
                        </span>

                        <h1>Welcome back.</h1>

                        <p>
                            Sign in to continue accessing better prices,
                            collective purchasing and your TradePamoja account.
                        </p>
                    </div>

                    {error && (
                        <div className="login-error" role="alert">
                            <span className="login-error-icon">!</span>
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="login-form">
                        <div className="login-field">
                            <label htmlFor="username">Username</label>

                            <input
                                id="username"
                                type="text"
                                name="username"
                                placeholder="Enter your username"
                                value={formData.username}
                                onChange={handleChange}
                                autoComplete="username"
                                required
                            />
                        </div>

                        <div className="login-field">
                            <label htmlFor="password">Password</label>

                            <input
                                id="password"
                                type="password"
                                name="password"
                                placeholder="Enter your password"
                                value={formData.password}
                                onChange={handleChange}
                                autoComplete="current-password"
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            className="login-submit"
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <span className="login-spinner" />
                                    Signing you in...
                                </>
                            ) : (
                                <>
                                    Log in to your account
                                    <span aria-hidden="true">→</span>
                                </>
                            )}
                        </button>
                    </form>

                    <div className="login-register">
                        <span>New to TradePamoja?</span>
                        <Link to="/register">Create an account</Link>
                    </div>

                    <div className="login-security">
                        <span aria-hidden="true">✓</span>
                        Secure access to your trading account
                    </div>
                </section>

                <aside className="login-showcase">
                    <div className="login-showcase-content">
                        <div className="login-showcase-brand">
                            <Brand to="/" size="large" />
                        </div>

                        <span className="login-showcase-label">
                            BUY TOGETHER. SAVE TOGETHER.
                        </span>

                        <h2>
                            Stronger traders.
                            <br />
                            Better buying power.
                        </h2>

                        <p>
                            Join other traders, combine your purchasing power
                            and access better wholesale prices through
                            collective buying.
                        </p>

                        <div className="login-benefits">
                            <div>
                                <span className="login-benefit-check">✓</span>
                                <span>Access collective purchasing groups</span>
                            </div>

                            <div>
                                <span className="login-benefit-check">✓</span>
                                <span>Discover products from suppliers</span>
                            </div>

                            <div>
                                <span className="login-benefit-check">✓</span>
                                <span>Manage orders and payments easily</span>
                            </div>
                        </div>
                    </div>

                    <div className="login-showcase-footer">
                        <span>TRADEPAMOJA</span>
                        <span>POWERED BY COLLECTIVE BUYING</span>
                    </div>
                </aside>
            </div>

            <footer className="login-footer">
                © {new Date().getFullYear()} TradePamoja. All rights reserved.
            </footer>
        </main>
    );
}

export default Login;
