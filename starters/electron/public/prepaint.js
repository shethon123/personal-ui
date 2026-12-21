// Applies the saved theme and density before first paint. It is a separate file because the strict
// Content-Security-Policy does not allow inline scripts.
;(function () {
  var theme = localStorage.getItem("theme")
  var dark = theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches
  document.documentElement.classList.add(dark ? "dark" : "light")
  document.documentElement.dataset.density = localStorage.getItem("density") === "compact" ? "compact" : "comfortable"
})()
