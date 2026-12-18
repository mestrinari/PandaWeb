const React = require("react")
const { createRoot } = require("react-dom/client")
const { Partitura } = require("../dist/Partitura.js")

const h = React.createElement
const root = createRoot(document.getElementById("root"))
window.readyCount = 0
window.renderCount = 0
window.errors = []
window.mount = (props, layout = {}) => {
  const instance = (key) =>
    h(Partitura, {
      key,
      onReady: () => window.readyCount++,
      onRender: () => window.renderCount++,
      onError: (error) => window.errors.push(error.message),
      ...props,
    })
  root.render(
    h(
      React.StrictMode,
      null,
      h(
        "div",
        {
          id: "fixture",
          style: { width: layout.width || "700px", display: layout.hidden ? "none" : "block" },
        },
        layout.multiple ? [instance("a"), instance("b")] : [instance("a")],
      ),
    ),
  )
}
window.unmountScores = () => root.render(null)
