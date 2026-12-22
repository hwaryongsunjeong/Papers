/// <reference types="vite/client" />
import '../../papers_web/src/styles/tokens.css';
import '../stories/catalog.css';
const preview = {
  parameters: {
    layout: 'padded',
    options: {
      storySort: { order: ['Papers', '입력', '표시', '탐색', '오버레이'] },
    },
  },
};
export default preview;
