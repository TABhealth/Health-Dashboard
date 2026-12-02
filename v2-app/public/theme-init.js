try {
  var t = localStorage.getItem('health-os-theme')
  document.documentElement.dataset.theme =
    t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
      ? 'dark'
      : 'light'
} catch (e) {
  document.documentElement.dataset.theme = 'light'
}
