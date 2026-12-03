// MDUI 设计系统：只取设计令牌与按钮组件。
// 页面上的输入控件必须保持原生 <input>/<select>：
// - 引擎会写 .value / .options（HTMLInputElement / HTMLSelectElement 契约）
// - 引擎的 status.reg() 只接受 <input> / <select> / <textarea>
import 'mdui/mdui.css';
import 'mdui/components/button/index.js';
