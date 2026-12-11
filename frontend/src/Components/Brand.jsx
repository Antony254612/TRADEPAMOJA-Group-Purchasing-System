import { Link } from 'react-router-dom';
import './Brand.css';

function Brand({
                   to = '/',
                   className = '',
                   showName = true,
                   size = 'normal',
               }) {
    return (
        <Link
            to={to}
            className={`tradepamoja-brand tradepamoja-brand--${size} ${className}`}
            aria-label="TradePamoja home"
        >
            <svg
                className="tp-brand-mark"
                viewBox="0 0 64 64"
                xmlns="http://www.w3.org/2000/svg"
                role="img"
                aria-label="TP monogram"
            >
                <rect
                    x="1"
                    y="1"
                    width="62"
                    height="62"
                    rx="16"
                    fill="#176B45"
                />

                <path
                    d="M12 16H42V23H31V49H23V23H12V16Z"
                    fill="#FFFFFF"
                />

                <path
                    d="M34 27H45C53 27 56 31 56 38C56 45 51 49 43 49H34V42H43C47 42 48 40 48 38C48 35 46 34 43 34H34V27Z"
                    fill="#FFFFFF"
                />

                <path
                    d="M9 43C22 40 34 31 48 12L54 17C42 38 27 50 11 52L9 43Z"
                    fill="#B7D96A"
                />
            </svg>

            {showName && (
                <span className="tp-brand-wordmark">
                    <span className="tp-brand-trade">Trade</span>
                    <span className="tp-brand-pamoja">Pamoja</span>
                </span>
            )}
        </Link>
    );
}

export default Brand;