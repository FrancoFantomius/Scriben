// Editor-level defaults, merged over js/settings/settings.js at mount time.
export const editorDefaults = {
  locale: 'en',
  ui: {
    toolbar: {
      container: '#toolbar',
      overflow: 'menu',
      responsiveTo: 'container',
      // Mode is controlled from the header segmented buttons instead;
      // Undo/Redo live in the header next to File.
      excludeItems: ['documentMode', 'undo', 'redo'],
    },
    comments: true,
    contextMenu: true,
  },
};
