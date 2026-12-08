// Preserve native image loading and cached-image detection without timers.
function syncImageState(image) {
  if (!image) return;
  image.dataset.imageState = image.complete
    ? (image.naturalWidth > 0 ? "ready" : "error")
    : "loading";
}

function ImageWithSkeleton({ onError, ...props }) {
  return (
    <img
      {...props}
      data-image-state="loading"
      ref={syncImageState}
      onLoad={(event) => syncImageState(event.currentTarget)}
      onError={(event) => {
        const retrying = onError?.(event) === true;
        event.currentTarget.dataset.imageState = retrying ? "loading" : "error";
      }}
    />
  );
}

export default ImageWithSkeleton;
