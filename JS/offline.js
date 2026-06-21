function retryConnection() {
  const btn = document.getElementById('retryBtn');
  btn.classList.add('loading');
  btn.disabled = true;

  setTimeout(() => {
    if (navigator.onLine) {
      window.location.reload();
    } else {
      btn.classList.remove('loading');
      btn.disabled = false;
      btn.style.transition = 'transform 0.08s';
      const shakes = [6, -5, 4, -3, 2, 0];
      shakes.reduce((p, x) =>
        p.then(() => new Promise(r => {
          btn.style.transform = `translateX(${x}px)`;
          setTimeout(r, 60);
        }))
      , Promise.resolve()).then(() => {
        btn.style.transform = '';
        btn.style.transition = '';
      });
    }
  }, 1200);
}

window.addEventListener('online', () => {
  window.location.reload();
});
