/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'widget',
  name: 'ElectroWidget',
  displayName: 'Electro',
  deploymentTarget: '17.0',
  colors: {
    $accent: '#00C2A8',
    $widgetBackground: '#0E1726',
  },
  frameworks: ['SwiftUI', 'WidgetKit', 'AppIntents'],
});
