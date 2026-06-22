import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Shield, AlertCircle } from 'lucide-react';
import { authApi } from '../api/auth';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/ui/Button';

export default function Login() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isLoading, setIsLoading] = useState(false);
  const error = searchParams.get('error');

  useEffect(() => {
    if (!loading && user) {
      navigate(user.role === 'admin' ? '/admin/sessions' : '/dashboard', { replace: true });
    }
  }, [user, loading, navigate]);

  const handleMicrosoftLogin = async () => {
    setIsLoading(true);
    try {
      const res = await authApi.getMicrosoftLoginUrl();
      window.location.href = res.data.auth_url;
    } catch {
      setIsLoading(false);
    }
  };

  const errorMessages: Record<string, string> = {
    no_access: "You don't have access. Contact your administrator.",
    oauth_error: 'Microsoft authentication failed. Please try again.',
    token_error: 'Failed to obtain access token. Please try again.',
    graph_error: 'Failed to fetch your profile. Please try again.',
  };

  if (loading) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1B4B8A] to-[#163d73] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#1B4B8A] rounded-2xl mb-4">
            <Shield className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Evidence Validation System</h1>
          <p className="text-gray-500 text-sm mt-2">AI-powered audit evidence validation</p>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 bg-red-50 border border-red-200 rounded-lg p-4">
            <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
            <p className="text-red-700 text-sm">{errorMessages[error] || 'An error occurred.'}</p>
          </div>
        )}

        <Button
          onClick={handleMicrosoftLogin}
          loading={isLoading}
          size="lg"
          className="w-full"
          leftIcon={
            <svg className="h-5 w-5" viewBox="0 0 21 21" fill="none">
              <rect x="1" y="1" width="9" height="9" fill="#f25022" />
              <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
              <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
              <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
            </svg>
          }
        >
          Sign in with Microsoft
        </Button>

        <p className="text-center text-gray-400 text-xs mt-6">
          Access by invitation only. Contact your administrator.
        </p>
      </div>
    </div>
  );
}
