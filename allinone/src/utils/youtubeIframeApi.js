// Loads YouTube's IFrame Player API script once, the first time a video is opened.

const SCRIPT_SRC = 'https://www.youtube.com/iframe_api';

let pending = null;

export function loadYouTubeIframeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);

  if (!pending) {
    pending = new Promise((resolve, reject) => {
      // The script announces itself through this one global callback.
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        resolve(window.YT);
      };

      const script = document.createElement('script');
      script.src = SCRIPT_SRC;
      script.onerror = () => {
        // Let the next video try again.
        pending = null;
        script.remove();
        reject(new Error('The YouTube player script could not be loaded.'));
      };
      document.head.appendChild(script);
    });
  }

  return pending;
}
