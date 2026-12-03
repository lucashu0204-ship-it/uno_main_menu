// 全螢幕切換

export function canFullscreen() {
  const el = window.document.documentElement;
  return !!(el.requestFullscreen || el.webkitRequestFullScreen || el.mozRequestFullScreen || el.msRequestFullscreen);
}

export function toggleFullscreen() {
  const doc = window.document;
  const docEl = doc.documentElement;
  const requestFullScreen = docEl.requestFullscreen || docEl.mozRequestFullScreen || docEl.webkitRequestFullScreen || docEl.msRequestFullscreen;
  const cancelFullScreen = doc.exitFullscreen || doc.mozCancelFullScreen || doc.webkitExitFullscreen || doc.msExitFullscreen;
  if (!doc.fullscreenElement && !doc.mozFullScreenElement && !doc.webkitFullscreenElement && !doc.msFullscreenElement) {
    if (requestFullScreen) {
      Promise.resolve(requestFullScreen.call(docEl))
        .then(() => window.screen.orientation && window.screen.orientation.lock && window.screen.orientation.lock('landscape'))
        .catch(() => {});
    }
  } else {
    if (cancelFullScreen) cancelFullScreen.call(doc).catch(() => {});
  }
}
