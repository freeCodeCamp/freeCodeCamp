import React, { useState } from 'react';

import './image-loader.css';

interface LazyImageProps {
  alt?: string;
  className?: string;
  height?: number;
  loadedClassName?: string;
  loadingClassName?: string;
  errorClassName?: string;
  offsetVertical?: number;
  src?: string;
  style?: React.CSSProperties;
  width?: number;
  onError?: () => void;
}

const LazyImage = ({
  className = '',
  loadedClassName = 'img-loaded',
  loadingClassName = 'img-loading',
  errorClassName = 'img-error',
  alt,
  src,
  style,
  onError
}: LazyImageProps): JSX.Element => {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  const fullClassName = `${className} ${
    error ? errorClassName : loaded ? loadedClassName : loadingClassName
  }`;

  return (
    <img
      alt={alt}
      className={fullClassName}
      onLoad={() => {
        setLoaded(true);
        setError(false);
      }}
      onError={() => {
        setError(true);
        if (onError) onError();
      }}
      src={src}
      style={style}
      loading='lazy'
    />
  );
};

export default LazyImage;
