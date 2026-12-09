// Preserve native image loading and cached-image detection without timers.
function syncImageState(image) {
  if (!image) return;
  image.dataset.imageState = image.complete
    ? (image.naturalWidth > 0 ? "ready" : "error")
    : "loading";
}

function ManagedImage({ onError, ...props }) {
  return (
    <img
      {...props}
      data-image-state="loading"
      ref={syncImageState}
      onLoad={(event) => { event.currentTarget.dataset.imageState = "ready"; }}
      onError={(event) => {
        const retrying = onError?.(event) === true;
        event.currentTarget.dataset.imageState = retrying ? "loading" : "error";
      }}
    />
  );
}

export default ManagedImage;
