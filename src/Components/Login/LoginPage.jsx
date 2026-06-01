// src/Components/Login/LoginPage.jsx
import React, { useState, useEffect } from 'react';
import AuthService from '../../services/AuthService';
import { 
    EnvelopeIcon, 
    LockClosedIcon, 
    UserIcon, 
    BuildingStorefrontIcon, 
    PhoneIcon, 
    EyeIcon, 
    EyeSlashIcon,
    CheckCircleIcon,
    XCircleIcon
} from '@heroicons/react/24/outline';

const gradients = [
    "from-blue-500 to-cyan-500",
    "from-cyan-500 to-sky-500",
    "from-indigo-500 to-blue-500",
    "from-sky-500 to-blue-500",
    "from-blue-600 to-cyan-600",
    "from-cyan-400 to-blue-500",
    "from-indigo-400 to-cyan-500"
];

const LoginPage = ({ onLoginSuccess }) => {
    const [isLogin, setIsLogin] = useState(true);
    const [showPassword, setShowPassword] = useState(false);
    const [gradientIndex, setGradientIndex] = useState(0);
    const [isFormFocused, setIsFormFocused] = useState(false);
    
    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        password: '',
        businessName: '',
        phoneNumber: ''
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const interval = setInterval(() => {
            setGradientIndex((prevIndex) => (prevIndex + 1) % gradients.length);
        }, 1000); 
        return () => clearInterval(interval);
    }, []);

    const passwordRules = [
        { id: 'length', text: 'At least 8 characters', regex: /.{8,}/ },
        { id: 'uppercase', text: 'One uppercase letter', regex: /[A-Z]/ },
        { id: 'number', text: 'One number', regex: /[0-9]/ },
        { id: 'special', text: 'One special character (!@#$%^&*)', regex: /[!@#$%^&*]/ },
    ];

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleFocus = () => setIsFormFocused(true);
    const handleBlur = () => setIsFormFocused(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        
        if (!isLogin) {
            const isPasswordValid = passwordRules.every(rule => rule.regex.test(formData.password));
            if (!isPasswordValid) {
                setError('Please ensure your password meets all security requirements.');
                return;
            }
        }

        setLoading(true);

        try {
            let response;
            if (isLogin) {
                response = await AuthService.login(formData.email, formData.password);
            } else {
                response = await AuthService.register(
                    formData.fullName,
                    formData.email,
                    formData.password,
                    formData.businessName,
                    formData.phoneNumber || ""
                );
            }

            if (response && response.token) {
                onLoginSuccess(response);
            } else {
                setError('Authentication failed. Please try again.');
            }
        } catch (err) {
            const errorMsg = err.response?.data?.message 
                || (typeof err.response?.data === 'string' ? err.response.data : err.message)
                || 'An unexpected error occurred.';
                
            setError(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-white text-gray-700 relative overflow-hidden font-['Inter',sans-serif] p-4 sm:p-6 md:p-8">
            
            {/* Simple White Background - No glows */}

            {/* Main Glass Container - White */}
            <div className={`z-10 bg-white border-2 rounded-3xl md:rounded-[2rem] flex flex-col lg:flex-row w-full max-w-md lg:max-w-4xl xl:max-w-5xl 2xl:max-w-6xl overflow-hidden transition-all duration-500 ease-out shadow-xl
                ${isFormFocused 
                    ? 'border-blue-400/50 shadow-[0_0_40px_rgba(59,130,246,0.15)] scale-[1.01]' 
                    : 'border-gray-200 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.1)] scale-100'}`}
            >
                
                {/* Left Side - Brand Section */}
                <div className="hidden lg:flex lg:w-5/12 bg-gradient-to-br from-gray-50 to-white flex-col p-10 xl:p-14 relative overflow-hidden border-r border-gray-200">
                    <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-5"></div>
                    
                    <div className="relative z-10 w-full flex-1 flex flex-col justify-center items-start">
                        
                        <div className="mb-4 w-32 h-32 xl:w-40 xl:h-40">
                            <img 
                                src="/Dukeslogo.svg" 
                                alt="Dukes Tech Logo" 
                                className="w-full h-full object-contain drop-shadow-md"
                            />
                        </div>

                        <h1 className={`text-5xl xl:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r ${gradients[gradientIndex]} tracking-widest mb-3 drop-shadow-sm transition-all duration-1000 ease-in-out`}>
                            DEXO
                        </h1>
                        <p className="text-lg xl:text-xl font-semibold text-gray-800 mb-5">
                            Smart Business Engine
                        </p>
                        <p className="text-gray-600 leading-relaxed text-sm xl:text-base">
                            Streamline your operations, manage finances, and scale your B2B commerce with our next-generation enterprise POS system.
                        </p>
                    </div>

                    <div className="relative z-10 flex gap-2.5 mt-8">
                        <div className="w-2.5 h-2.5 xl:w-3 xl:h-3 rounded-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.3)]"></div>
                        <div className="w-2.5 h-2.5 xl:w-3 xl:h-3 rounded-full bg-cyan-400/60"></div>
                        <div className="w-2.5 h-2.5 xl:w-3 xl:h-3 rounded-full bg-gray-300"></div>
                    </div>
                </div>

                {/* Right Side - Form Section */}
                <div className="w-full lg:w-7/12 p-6 sm:p-8 xl:p-12 flex flex-col justify-center bg-white">
                    
                    {/* Mobile Branding */}
                    <div className="lg:hidden text-center mb-6 flex flex-col items-center">
                        <div className="mb-3 w-16 h-16 sm:w-20 sm:h-20">
                            <img 
                                src="/Dukeslogo.svg" 
                                alt="Dukes Tech Logo" 
                                className="w-full h-full object-contain drop-shadow-sm"
                            />
                        </div>

                        <h1 className={`text-4xl sm:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r ${gradients[gradientIndex]} tracking-widest transition-all duration-1000 ease-in-out`}>
                            DEXO
                        </h1>
                        <p className="text-gray-500 text-xs mt-1.5 uppercase tracking-widest font-bold">Smart Business Engine</p>
                    </div>

                    <div className="mb-6 xl:mb-8">
                        <h2 className="text-2xl xl:text-3xl font-bold text-gray-900 mb-2">
                            {isLogin ? 'Welcome Back' : 'Create an Account'}
                        </h2>
                        <p className="text-gray-600 text-sm xl:text-base">
                            {isLogin ? 'Enter your credentials to access your dashboard.' : 'Fill in the details below to setup your workspace.'}
                        </p>
                    </div>

                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl mb-5 text-sm flex items-start gap-3 animate-fade-in-up">
                            <XCircleIcon className="w-5 h-5 shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-3.5 xl:space-y-4">
                        {!isLogin && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 xl:gap-4">
                                {/* Full Name */}
                                <div className="relative group">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                        <UserIcon className="h-5 w-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                                    </div>
                                    <input
                                        type="text" name="fullName" placeholder="Full Name" required
                                        value={formData.fullName} 
                                        onChange={handleChange}
                                        onFocus={handleFocus} 
                                        onBlur={handleBlur}
                                        className="w-full pl-10 pr-4 py-2.5 xl:py-3 bg-gray-50 border border-gray-300 rounded-lg xl:rounded-xl text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                                    />
                                </div>
                                {/* Business Name */}
                                <div className="relative group">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                        <BuildingStorefrontIcon className="h-5 w-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                                    </div>
                                    <input
                                        type="text" name="businessName" placeholder="Business Name" required
                                        value={formData.businessName} 
                                        onChange={handleChange}
                                        onFocus={handleFocus} 
                                        onBlur={handleBlur}
                                        className="w-full pl-10 pr-4 py-2.5 xl:py-3 bg-gray-50 border border-gray-300 rounded-lg xl:rounded-xl text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                                    />
                                </div>
                            </div>
                        )}

                        {/* Email Address */}
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                <EnvelopeIcon className="h-5 w-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                            </div>
                            <input
                                type="email" name="email" placeholder="Email Address" required
                                value={formData.email} 
                                onChange={handleChange}
                                onFocus={handleFocus} 
                                onBlur={handleBlur}
                                className="w-full pl-10 pr-4 py-2.5 xl:py-3 bg-gray-50 border border-gray-300 rounded-lg xl:rounded-xl text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                            />
                        </div>

                        {/* Phone Number (Registration Only) */}
                        {!isLogin && (
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                    <PhoneIcon className="h-5 w-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                                </div>
                                <input
                                    type="tel" name="phoneNumber" placeholder="Phone Number (Optional)"
                                    value={formData.phoneNumber} 
                                    onChange={handleChange}
                                    onFocus={handleFocus} 
                                    onBlur={handleBlur}
                                    className="w-full pl-10 pr-4 py-2.5 xl:py-3 bg-gray-50 border border-gray-300 rounded-lg xl:rounded-xl text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                                />
                            </div>
                        )}

                        {/* Password Field */}
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                <LockClosedIcon className="h-5 w-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                            </div>
                            <input
                                type={showPassword ? "text" : "password"} 
                                name="password" 
                                placeholder="Password" 
                                required
                                value={formData.password} 
                                onChange={handleChange}
                                onFocus={handleFocus} 
                                onBlur={handleBlur}
                                className="w-full pl-10 pr-10 py-2.5 xl:py-3 bg-gray-50 border border-gray-300 rounded-lg xl:rounded-xl text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-gray-600 transition-colors focus:outline-none"
                            >
                                {showPassword ? (
                                    <EyeSlashIcon className="h-5 w-5" />
                                ) : (
                                    <EyeIcon className="h-5 w-5" />
                                )}
                            </button>
                        </div>

                        {/* Password Requirements (Registration Only) */}
                        {!isLogin && (
                            <div className="bg-gray-50 rounded-lg xl:rounded-xl p-3.5 border border-gray-200 transition-all duration-300">
                                <p className="text-[10px] xl:text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Password Requirements</p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 xl:gap-2">
                                    {passwordRules.map((rule) => {
                                        const isMet = rule.regex.test(formData.password);
                                        return (
                                            <div key={rule.id} className="flex items-center gap-2 text-[11px] xl:text-xs">
                                                {isMet ? (
                                                    <CheckCircleIcon className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-blue-500 transition-colors duration-300" />
                                                ) : (
                                                    <div className="w-3.5 h-3.5 xl:w-4 xl:h-4 rounded-full border border-gray-400 transition-colors duration-300"></div>
                                                )}
                                                <span className={`${isMet ? "text-gray-700" : "text-gray-500"} transition-colors duration-300`}>
                                                    {rule.text}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Submit Button - Blue/Cyan Gradient */}
                        <button
                            type="submit"
                            disabled={loading}
                            onFocus={handleFocus}
                            onBlur={handleBlur}
                            className="w-full py-3 xl:py-3.5 mt-2 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-lg xl:rounded-xl font-bold text-sm xl:text-base hover:from-blue-600 hover:to-cyan-600 hover:shadow-lg transition-all duration-300 transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                        >
                            {loading ? (
                                <span className="flex items-center justify-center gap-2">
                                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Authenticating...
                                </span>
                            ) : (
                                isLogin ? 'Sign In' : 'Create Workspace'
                            )}
                        </button>
                    </form>

                    {/* Toggle Mode */}
                    <div className="mt-6 xl:mt-8 text-center border-t border-gray-200 pt-5 xl:pt-6">
                        <p className="text-gray-600 text-sm xl:text-base">
                            {isLogin ? "Don't have an account? " : "Already have an account? "}
                            <button
                                type="button"
                                onClick={() => {
                                    setIsLogin(!isLogin);
                                    setError('');
                                    setFormData({...formData, password: ''});
                                }}
                                className="text-blue-600 font-bold hover:text-blue-700 transition-colors focus:outline-none ml-1"
                            >
                                {isLogin ? 'Register now' : 'Sign in'}
                            </button>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LoginPage;