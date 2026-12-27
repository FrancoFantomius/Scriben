// Editor-level defaults, merged over js/settings/settings.js at mount time.
export const editorDefaults = {
  locale: 'en',
  ui: {
    toolbar: {
      container: '#toolbar',
      overflow: 'menu',
      responsiveTo: 'container',
      // Mode is controlled from the header segmented buttons instead;
      // Undo/Redo are not exposed in the UI.
      excludeItems: ['documentMode', 'undo', 'redo'], 
    },
    comments: true,
    contextMenu: true,
  },
};
