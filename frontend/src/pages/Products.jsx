
import { useEffect, useState } from 'react';
import api from '../services/api';

function Products() {

    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {

        const fetchProducts = async () => {
            try {
                const response = await api.get('products/');
                setProducts(response.data);
            } catch (err) {
                console.error('Product fetching error:', err);
                setError('Unable to load products. Please try again.');
            } finally {
                setLoading(false);
            }
        };

        fetchProducts();

    }, []);

    if (loading) {
        return (
            <div className="container mt-5 text-center">
                <div className="spinner-border text-primary"></div>
                <p className="mt-2">Loading products...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="container mt-5">
                <div className="alert alert-danger">
                    {error}
                </div>
            </div>
        );
    }

    return (
        <div className="container mt-5">

            <h2 className="mb-4">Available Products</h2>

            {products.length === 0 ? (

                <div className="alert alert-info">
                    No products are currently available.
                </div>

            ) : (

                <div className="row">

                    {products.map((product) => (

                        <div className="col-md-4 mb-4" key={product.id}>

                            <div className="card h-100 shadow-sm">

                                <div className="card-body">

                                    <h5 className="card-title">
                                        {product.name}
                                    </h5>

                                    <p className="card-text">
                                        {product.description}
                                    </p>

                                    <p>
                                        <strong>Category:</strong> {product.category}
                                    </p>

                                    <p>
                                        <strong>Unit:</strong> {product.unit}
                                    </p>

                                    <p>
                                        <strong>Minimum quantity:</strong>{' '}
                                        {product.minimum_order_quantity}
                                    </p>

                                    <h5 className="text-primary">
                                        KES {product.wholesale_price}
                                    </h5>

                                </div>

                            </div>

                        </div>

                    ))}

                </div>

            )}

        </div>
    );
}

export default Products;
