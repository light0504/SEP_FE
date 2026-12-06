import { useState } from 'react'
import AdminPasswordForm from './components/auth/AdminPasswordForm'
import logo from './assets/logo.png'
import './styles/adminLogin.css'

export default function AdminLoginScreen({ onLogin, onGoogleLogin, notice }: {
  onLogin: (username: string, password: string) => Promise<void>
  onGoogleLogin: (accessToken: string) => Promise<void>
  notice?: string
}) {
  const [method, setMethod] = useState<'google' | 'password'>('google')
  const [googleMessage, setGoogleMessage] = useState('')
  const [googleBusy, setGoogleBusy] = useState(false)

  async function loginWithGoogle() {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
    if (!clientId) {
      setGoogleMessage('Thiếu VITE_GOOGLE_CLIENT_ID trong FE.')
      return
    }
    if (!window.google?.accounts?.oauth2) {
      setGoogleMessage('Google SDK chưa tải. Thử lại sau giây lát.')
      return
    }

    setGoogleBusy(true)
    setGoogleMessage('')
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: async response => {
        if (response.error || !response.access_token) {
          setGoogleMessage(response.error || 'Không lấy được Google access token.')
          setGoogleBusy(false)
          return
        }
        try {
          await onGoogleLogin(response.access_token)
        } catch (reason) {
          setGoogleMessage(reason instanceof Error ? reason.message : 'Google login thất bại.')
        } finally {
          setGoogleBusy(false)
        }
      },
    })
    tokenClient.requestAccessToken({ prompt: 'select_account' })
  }

  return <main className="portal-login-page">
    <div className="portal-login-shell">
      <section className="portal-login-hero" aria-label="FPT University Fbus">
        <div className="portal-login-shape portal-login-shape-top" aria-hidden="true" />
        <div className="portal-login-shape portal-login-shape-left" aria-hidden="true" />
        <div className="portal-login-shape portal-login-shape-right" aria-hidden="true" />
        <div className="portal-login-shape portal-login-shape-bottom" aria-hidden="true" />
        <div className="portal-login-identity">
          <img className="portal-login-logo" src={logo} alt="FPT University" width={120} height={120} />
          <p className="portal-login-university">FPT University</p>
          <p className="portal-login-product">Fbus</p>
        </div>
      </section>

      <section className="portal-login-sheet" aria-labelledby="portal-login-title">
        {notice ? <div className="portal-login-message portal-login-error" role="alert">{notice}</div> : null}
        {method === 'google' ? <>
          <h1 id="portal-login-title">Đăng nhập</h1>
          <button className="portal-login-google" type="button" disabled={googleBusy} onClick={() => void loginWithGoogle()}>
            <span className="portal-login-google-icon" aria-hidden="true">G</span>
            <span>{googleBusy ? 'Đang xác thực Google…' : 'Đăng nhập bằng Google'}</span>
            {googleBusy ? <span className="portal-login-loading" aria-hidden="true" /> : null}
          </button>
          {googleMessage ? <p className="portal-login-message portal-login-info" role="status">{googleMessage}</p> : null}
          <div className="portal-login-or"><span />HOẶC<span /></div>
          <button className="portal-login-password-link" type="button" onClick={() => { setGoogleMessage(''); setMethod('password') }}>
            Dùng tài khoản / mật khẩu <span>Tạm thời</span>
          </button>
        </> : <AdminPasswordForm onLogin={onLogin} onBack={() => setMethod('google')} />}
      </section>
    </div>
  </main>
}
