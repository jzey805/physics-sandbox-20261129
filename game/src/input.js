// Topple Yard — mouse and keyboard input. The canvas reports
// drags; this module turns them into tool actions for main.js.
// Tools: beam, plank, ball, box, wheel, rope, grab, erase, boom.
export const TOOLS = ['beam', 'plank', 'ball', 'box', 'wheel', 'rope', 'grab', 'erase', 'boom'];
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, onTool) {
  let tool = 'beam';
  let down = false;
  let startX = 0;
  let startY = 0;
  let mouseX = 0;
  let mouseY = 0;
  let actions = 0;
  let grabbed = null;
  let dragBody = null;

  function pos(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('mousedown', (event) => {
    const p = pos(event);
    down = true;
    startX = p.x; startY = p.y;
    mouseX = p.x; mouseY = p.y;
    onTool('down', tool, p.x, p.y);
  });
  canvas.addEventListener('mousemove', (event) => {
    const p = pos(event);
    mouseX = p.x; mouseY = p.y;
    if (down) onTool('move', tool, p.x, p.y);
  });
  window.addEventListener('mouseup', (event) => {
    if (!down) return;
    const p = pos(event);
    down = false;
    onTool('up', tool, p.x, p.y, startX, startY);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const idx = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].indexOf(key);
    if (idx >= 0 && idx < TOOLS.length) setTool(TOOLS[idx]);
    else if (key === ' ') { actions |= ACTION_CONFIRM; event.preventDefault(); }
    else if (key === 'p') actions |= ACTION_PAUSE;
  });

  function setTool(next) {
    tool = next;
    onTool('tool', tool, mouseX, mouseY);
  }

  function takeActions() {
    const a = actions;
    actions = 0;
    return a;
  }

  return {
    get tool() { return tool; },
    setTool,
    get down() { return down; },
    get start() { return { x: startX, y: startY }; },
    get mouse() { return { x: mouseX, y: mouseY }; },
    takeActions,
    set grabbed(p) { grabbed = p; },
    get grabbed() { return grabbed; },
    set dragBody(b) { dragBody = b; },
    get dragBody() { return dragBody; },
  };
}
