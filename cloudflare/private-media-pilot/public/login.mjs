const form = document.querySelector('form');
const submit = document.getElementById('submit');
const status = document.getElementById('status');

form.addEventListener('submit', async event => {
  event.preventDefault();
  submit.disabled = true;
  status.textContent = 'A verificar a conta…';
  try {
    const response = await fetch('/ensaio/entrar/', {
      method: 'POST', credentials: 'same-origin',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({code: form.elements.code.value.trim()}),
    });
    if (response.ok) {
      location.replace('/ensaio/');
      return;
    }
    status.textContent = response.status === 401 ? 'O código está incorreto, expirou ou já foi usado.' : 'A entrada está temporariamente indisponível.';
  } catch {
    status.textContent = 'Verifica a ligação e tenta novamente.';
  }
  submit.disabled = false;
});
submit.disabled = false;
