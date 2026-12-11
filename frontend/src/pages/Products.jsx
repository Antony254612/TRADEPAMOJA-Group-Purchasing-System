
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Brand from '../components/Brand';
import './Products.css';

// Displays an uploaded image or a placeholder when no image is available.
function ProductImage({ image, name }) {
    const [imageFailed, setImageFailed] = useState(false);

    if (!image || imageFailed) {
        return (
            <div className="product-image-placeholder">
                <span aria-hidden="true">◈</span>
                <small>Product image unavailable</small>
            </div>
        );
    }

    return (
        <img
            className="product-image"
            src={image}
            alt={name}
            loading="lazy"
            onError={() => setImageFailed(true)}
        />
    );
}

function Products() {
    const { user, logout, isAuthenticated } = useAuth();
    const navigate = useNavigate();

    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [sortOrder, setSortOrder] = useState('name');

    const [retryCount, setRetryCount] = useState(0);
    const [showProductForm, setShowProductForm] = useState(false);
    const [creatingProduct, setCreatingProduct] = useState(false);
    const [createError, setCreateError] = useState('');
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState('');
    const [productForm, setProductForm] = useState({
        name: '',
        description: '',
        category: 'OTHER',
        unit: '',
        minimum_order_quantity: '1',
        wholesale_price: '',
    });

    const isSupplier = user?.role === 'SUPPLIER';
    const isTrader = user?.role === 'TRADER';
    const productCategories = [
        ['FOOD', 'Food and Groceries'],
        ['CLOTHING', 'Clothing'],
        ['ELECTRONICS', 'Electronics'],
        ['BEAUTY', 'Beauty and Cosmetics'],
        ['HOUSEHOLD', 'Household Goods'],
        ['OTHER', 'Other'],
    ];

    const dashboardLink = isSupplier
        ? '/supplier-dashboard'
        : '/dashboard';

    const handleLogout = async () => {
        try {
            await logout();
            navigate('/login');
        } catch (err) {
            console.error('Logout error:', err);
        }
    };

    useEffect(() => {
        let isMounted = true;

        const fetchProducts = async () => {
            setLoading(true);
            setError('');

            try {
                const response = await api.get('products/');

                const data = response.data;
                const productList = Array.isArray(data)
                    ? data
                    : Array.isArray(data?.results)
                        ? data.results
                        : [];

                if (isMounted) {
                    setProducts(productList);
                }
            } catch (err) {
                console.error('Product fetching error:', err);

                if (isMounted) {
                    setError('Unable to load products. Please try again.');
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        fetchProducts();

        return () => {
            isMounted = false;
        };
    }, [retryCount]);

    const getCategory = (product) => {
        if (typeof product.category === 'string') {
            return product.category;
        }

        return product.category?.name || 'General';
    };

    const categories = useMemo(() => {
        const values = products
            .map((product) => getCategory(product))
            .filter(Boolean);

        return ['All', ...new Set(values)].sort((a, b) => {
            if (a === 'All') return -1;
            if (b === 'All') return 1;
            return a.localeCompare(b);
        });
    }, [products]);

    const filteredProducts = useMemo(() => {
        let result = [...products];

        const search = searchTerm.trim().toLowerCase();

        if (search) {
            result = result.filter((product) => {
                const name = product.name?.toLowerCase() || '';
                const description = product.description?.toLowerCase() || '';
                const category = getCategory(product).toLowerCase();

                return (
                    name.includes(search) ||
                    description.includes(search) ||
                    category.includes(search)
                );
            });
        }

        if (selectedCategory !== 'All') {
            result = result.filter(
                (product) => getCategory(product) === selectedCategory
            );
        }

        if (sortOrder === 'price-low') {
            result.sort(
                (a, b) =>
                    Number(a.wholesale_price) - Number(b.wholesale_price)
            );
        } else if (sortOrder === 'price-high') {
            result.sort(
                (a, b) =>
                    Number(b.wholesale_price) - Number(a.wholesale_price)
            );
        } else {
            result.sort((a, b) =>
                (a.name || '').localeCompare(b.name || '')
            );
        }

        return result;
    }, [products, searchTerm, selectedCategory, sortOrder]);

    const formatPrice = (price) => {
        const amount = Number(price);

        if (!Number.isFinite(amount)) {
            return '0.00';
        }

        return amount.toLocaleString('en-KE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    };

    const handleResetFilters = () => {
        setSearchTerm('');
        setSelectedCategory('All');
        setSortOrder('name');
    };

    useEffect(() => () => {
        if (imagePreview) {
            URL.revokeObjectURL(imagePreview);
        }
    }, [imagePreview]);

    const handleProductFieldChange = (event) => {
        const { name, value } = event.target;
        setProductForm((current) => ({ ...current, [name]: value }));
    };

    const handleImageChange = (event) => {
        const file = event.target.files?.[0] || null;
        setCreateError('');

        if (file && !file.type.startsWith('image/')) {
            setImageFile(null);
            setImagePreview('');
            event.target.value = '';
            setCreateError('Choose a valid image file.');
            return;
        }

        if (file && file.size > 5 * 1024 * 1024) {
            setImageFile(null);
            setImagePreview('');
            event.target.value = '';
            setCreateError('Product images must not exceed 5 MB.');
            return;
        }

        setImageFile(file);
        setImagePreview(file ? URL.createObjectURL(file) : '');
    };

    const handleCreateProduct = async (event) => {
        event.preventDefault();
        setCreatingProduct(true);
        setCreateError('');

        const payload = new FormData();
        Object.entries(productForm).forEach(([key, value]) => {
            payload.append(key, value);
        });

        if (imageFile) {
            payload.append('image', imageFile);
        }

        try {
            const response = await api.post('products/', payload, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            setProducts((current) => [...current, response.data]);
            setProductForm({
                name: '',
                description: '',
                category: 'OTHER',
                unit: '',
                minimum_order_quantity: '1',
                wholesale_price: '',
            });
            setImageFile(null);
            setImagePreview('');
            setShowProductForm(false);
        } catch (err) {
            console.error('Product creation error:', err);
            const responseData = err.response?.data;
            const fieldErrors = responseData && typeof responseData === 'object'
                ? Object.values(responseData).flat().filter((value) => typeof value === 'string')
                : [];
            setCreateError(
                responseData?.detail ||
                responseData?.error ||
                fieldErrors.join(' ') ||
                'Unable to create product. Please try again.'
            );
        } finally {
            setCreatingProduct(false);
        }
    };

    return (
        <div className="products-page">

            {/* NAVIGATION */}
            <header className="products-header">
                <Brand to="/" />

                <nav className="products-nav">

                    {isAuthenticated ? (
                        <>
                            <Link to={dashboardLink}>
                                Dashboard
                            </Link>

                            <Link to="/products" className="active">
                                Explore Products
                            </Link>

                            <Link to="/suppliers">
                                Suppliers
                            </Link>

                            <Link to="/groups">
                                Purchasing Groups
                            </Link>

                            {isTrader && (
                                <>
                                    <Link to="/my-groups">
                                        My Groups
                                    </Link>

                                    <Link to="/my-orders">
                                        My Orders
                                    </Link>
                                </>
                            )}

                            {isSupplier && (
                                <Link to="/supplier-orders">
                                    Incoming Orders
                                </Link>
                            )}

                            <button
                                type="button"
                                onClick={handleLogout}
                                style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: '#dce8df',
                                    fontSize: '13px',
                                    fontFamily: 'inherit',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                Log Out
                            </button>
                        </>
                    ) : (
                        <>
                            <Link to="/products" className="active">
                                Explore Products
                            </Link>

                            <Link to="/suppliers">
                                Suppliers
                            </Link>

                            <Link to="/login">
                                Login
                            </Link>

                            <Link to="/register">
                                Get Started
                            </Link>
                        </>
                    )}

                </nav>
            </header>

            <main className="products-content">

                <section className="products-intro">
                    <span className="products-eyebrow">
                        Collective Buying Marketplace
                    </span>

                    <h1>Explore Products</h1>

                    <p>
                        Discover wholesale products and find opportunities
                        to purchase together with other traders.
                    </p>
                </section>

                {isSupplier && (
                    <section className="supplier-product-create">
                        <div className="supplier-product-create-heading">
                            <div>
                                <h2>Manage your products</h2>
                                <p>Add a product to your wholesale catalogue.</p>
                            </div>
                            <button
                                type="button"
                                className="supplier-product-toggle"
                                onClick={() => {
                                    setShowProductForm((visible) => !visible);
                                    setCreateError('');
                                }}
                                aria-expanded={showProductForm}
                                aria-controls="supplier-product-form"
                            >
                                {showProductForm ? 'Cancel' : '+ Add product'}
                            </button>
                        </div>

                        {showProductForm && (
                            <form
                                id="supplier-product-form"
                                className="supplier-product-form"
                                onSubmit={handleCreateProduct}
                            >
                                {createError && (
                                    <div className="supplier-product-error" role="alert">
                                        {createError}
                                    </div>
                                )}

                                <div className="supplier-product-fields">
                                    <label>
                                        Product name
                                        <input
                                            name="name"
                                            value={productForm.name}
                                            onChange={handleProductFieldChange}
                                            maxLength={200}
                                            required
                                        />
                                    </label>

                                    <label>
                                        Category
                                        <select
                                            name="category"
                                            value={productForm.category}
                                            onChange={handleProductFieldChange}
                                            required
                                        >
                                            {productCategories.map(([value, label]) => (
                                                <option key={value} value={value}>{label}</option>
                                            ))}
                                        </select>
                                    </label>

                                    <label>
                                        Unit (e.g. kilogram, carton)
                                        <input
                                            name="unit"
                                            value={productForm.unit}
                                            onChange={handleProductFieldChange}
                                            maxLength={50}
                                            required
                                        />
                                    </label>

                                    <label>
                                        Minimum order quantity
                                        <input
                                            name="minimum_order_quantity"
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={productForm.minimum_order_quantity}
                                            onChange={handleProductFieldChange}
                                            required
                                        />
                                    </label>

                                    <label>
                                        Wholesale price (KES)
                                        <input
                                            name="wholesale_price"
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            value={productForm.wholesale_price}
                                            onChange={handleProductFieldChange}
                                            required
                                        />
                                    </label>

                                    <label className="supplier-product-description">
                                        Description
                                        <textarea
                                            name="description"
                                            value={productForm.description}
                                            onChange={handleProductFieldChange}
                                            rows="3"
                                        />
                                    </label>
                                </div>

                                <div className="supplier-product-image-field">
                                    <label htmlFor="supplier-product-image">
                                        Product image <span>(optional, max 5 MB)</span>
                                    </label>
                                    <input
                                        id="supplier-product-image"
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageChange}
                                    />
                                    {imagePreview && (
                                        <img
                                            className="supplier-product-image-preview"
                                            src={imagePreview}
                                            alt="Selected product preview"
                                        />
                                    )}
                                </div>

                                <button
                                    type="submit"
                                    className="supplier-product-submit"
                                    disabled={creatingProduct}
                                >
                                    {creatingProduct ? 'Creating product…' : 'Create product'}
                                </button>
                            </form>
                        )}
                    </section>
                )}

                {!loading && !error && products.length > 0 && (
                    <section className="products-toolbar">

                        <div className="products-search">
                            <span className="search-icon">⌕</span>

                            <input
                                type="search"
                                placeholder="Search products..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                aria-label="Search products"
                            />
                        </div>

                        <div className="products-filters">

                            <select
                                value={selectedCategory}
                                onChange={(e) =>
                                    setSelectedCategory(e.target.value)
                                }
                                aria-label="Filter by category"
                            >
                                {categories.map((category) => (
                                    <option key={category} value={category}>
                                        {category === 'All'
                                            ? 'All Categories'
                                            : category}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={sortOrder}
                                onChange={(e) => setSortOrder(e.target.value)}
                                aria-label="Sort products"
                            >
                                <option value="name">Sort: Name</option>
                                <option value="price-low">
                                    Price: Low to High
                                </option>
                                <option value="price-high">
                                    Price: High to Low
                                </option>
                            </select>
                        </div>

                    </section>
                )}

                {loading && (
                    <div className="products-message">
                        <div className="products-spinner"></div>
                        <p>Loading available products...</p>
                    </div>
                )}

                {!loading && error && (
                    <div className="products-message products-error">
                        <h3>Unable to load products</h3>
                        <p>{error}</p>

                        <button
                            className="products-retry-button"
                            onClick={() => setRetryCount((count) => count + 1)}
                        >
                            Try Again
                        </button>
                    </div>
                )}

                {!loading && !error && products.length === 0 && (
                    <div className="products-message">
                        <div className="empty-products-icon">◈</div>

                        <h3>No products available</h3>

                        <p>
                            There are currently no products available.
                            Please check again later.
                        </p>
                    </div>
                )}

                {!loading && !error && products.length > 0 && (
                    <>
                        <div className="products-results">
                            <span>
                                Showing <strong>{filteredProducts.length}</strong>{' '}
                                of <strong>{products.length}</strong> products
                            </span>

                            {(searchTerm || selectedCategory !== 'All') && (
                                <button
                                    className="clear-filters-button"
                                    onClick={handleResetFilters}
                                >
                                    Clear filters
                                </button>
                            )}
                        </div>

                        {filteredProducts.length > 0 ? (
                            <section className="products-grid">

                                {filteredProducts.map((product) => (
                                    <article
                                        className="product-card"
                                        key={product.id}
                                    >
                                        <div className="product-card-image">
                                            <ProductImage
                                                image={product.image}
                                                name={product.name}
                                            />
                                        </div>

                                        <div className="product-card-top">
                                            <span className="product-category">
                                                {getCategory(product)}
                                            </span>
                                        </div>

                                        <h2>{product.name}</h2>

                                        <p className="product-description">
                                            {product.description ||
                                                'Quality wholesale product available for collective purchasing.'}
                                        </p>

                                        <div className="product-details">
                                            <div className="product-detail">
                                                <span>Unit</span>
                                                <strong>
                                                    {product.unit || '—'}
                                                </strong>
                                            </div>

                                            <div className="product-detail">
                                                <span>Minimum quantity</span>
                                                <strong>
                                                    {product.minimum_order_quantity ?? '—'}
                                                </strong>
                                            </div>
                                        </div>

                                        <div className="product-price-area">
                                            <div>
                                                <span className="product-price-label">
                                                    Wholesale price
                                                </span>

                                                <div className="product-price">
                                                    KES {formatPrice(
                                                    product.wholesale_price
                                                )}
                                                </div>
                                            </div>
                                        </div>
                                    </article>
                                ))}

                            </section>
                        ) : (
                            <div className="products-message">
                                <h3>No matching products</h3>

                                <p>
                                    Try changing your search term or category
                                    filter.
                                </p>

                                <button
                                    className="products-retry-button"
                                    onClick={handleResetFilters}
                                >
                                    Clear Filters
                                </button>
                            </div>
                        )}
                    </>
                )}

                {/* PUBLIC VISITOR CALL TO ACTION */}
                {!isAuthenticated && (
                    <section
                        style={{
                            marginTop: '40px',
                            padding: '28px',
                            borderRadius: '14px',
                            background: '#e7efd9',
                            textAlign: 'center',
                        }}
                    >
                        <h2 style={{ color: '#18352b', marginBottom: '10px' }}>
                            Ready to purchase together?
                        </h2>

                        <p style={{ color: '#536b4e', marginBottom: '18px' }}>
                            Create an account to access purchasing groups,
                            join other traders and participate in collective
                            orders.
                        </p>

                        <Link
                            to="/register"
                            style={{
                                display: 'inline-block',
                                padding: '12px 22px',
                                borderRadius: '8px',
                                background: '#234b36',
                                color: '#fff',
                                fontWeight: '700',
                            }}
                        >
                            Get Started
                        </Link>
                    </section>
                )}

            </main>
        </div>
    );
}

export default Products;
