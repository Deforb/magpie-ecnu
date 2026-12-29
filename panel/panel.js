const statusLine = document.querySelector('small')
const show = document.querySelector('#show')
document.querySelector('#copy').onclick = async () => {
  try {
    await magpie.copy(document.querySelector('#url').textContent)
    statusLine.textContent = '已复制 Base URL'
  } catch {
    statusLine.textContent = '请选中地址后按 Ctrl+C 复制'
  }
}
show.onclick = async () => {
  show.disabled = true
  try {
    const options = await magpie.options.get()
    await magpie.options.set({...options, ecnuOpenKeyAt: Date.now()})
    statusLine.textContent = '请在本机窗口查看。若未弹出，可在用量页点击「查看 API Key」。'
  } catch {
    statusLine.textContent = '未能打开，请到用量页点击「查看 API Key」。'
  } finally {
    setTimeout(() => { show.disabled = false }, 1500)
  }
}
