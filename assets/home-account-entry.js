(() => {
  'use strict';
  const labels = {
  "en": [
    "Already have an account?",
    "Use your email and password to open your account.",
    "Sign in to my account"
  ],
  "pt": [
    "Já tem conta?",
    "Use o seu email e a palavra-passe para entrar na sua área pessoal.",
    "Entrar na minha conta"
  ],
  "es": [
    "¿Ya tienes una cuenta?",
    "Usa tu correo electrónico y contraseña para acceder a tu área personal.",
    "Entrar en mi cuenta"
  ],
  "fr": [
    "Vous avez déjà un compte ?",
    "Utilisez votre adresse e-mail et votre mot de passe pour accéder à votre espace personnel.",
    "Me connecter"
  ],
  "de": [
    "Sie haben bereits ein Konto?",
    "Melden Sie sich mit Ihrer E-Mail-Adresse und Ihrem Passwort an.",
    "Bei meinem Konto anmelden"
  ],
  "ja": [
    "アカウントをお持ちですか？",
    "メールアドレスとパスワードでログインしてください。",
    "ログイン"
  ],
  "zh": [
    "已有账户？",
    "使用电子邮箱和密码登录个人账户。",
    "登录我的账户"
  ],
  "ar": [
    "هل لديك حساب بالفعل؟",
    "استخدم بريدك الإلكتروني وكلمة المرور للدخول إلى حسابك.",
    "تسجيل الدخول إلى حسابي"
  ],
  "ru": [
    "Уже есть аккаунт?",
    "Войдите в личный кабинет с помощью электронной почты и пароля.",
    "Войти в свой аккаунт"
  ],
  "uk": [
    "Вже маєте обліковий запис?",
    "Увійдіть за допомогою електронної пошти та пароля.",
    "Увійти до мого облікового запису"
  ]
};
  const refresh = () => {
    const lang = (document.documentElement.lang || 'en').split('-')[0];
    const words = Object.hasOwn(labels, lang) ? labels[lang] : labels.en;
    for (const node of document.querySelectorAll('[data-account-entry-copy]')) {
      node.textContent = words[Number(node.dataset.accountEntryCopy)];
    }
  };
  new MutationObserver(refresh).observe(document.documentElement, {attributes:true,attributeFilter:['lang']});
  refresh();
})();
