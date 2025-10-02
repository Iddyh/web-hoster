
import React, { useState, useRef, useCallback } from 'react';
import { AppStatus, DomainStatus } from './types';
import { UploadCloudIcon, FileIcon, LinkIcon, CopyIcon, CheckCircleIcon, ExternalLinkIcon, AlertTriangleIcon, GlobeIcon } from './components/icons';

const App: React.FC = () => {
    const [status, setStatus] = useState<AppStatus>(AppStatus.Idle);
    const [files, setFiles] = useState<File[]>([]);
    const [hostedUrl, setHostedUrl] = useState<string>('');
    const [errorMessage, setErrorMessage] = useState<string>('');
    const [isCopied, setIsCopied] = useState<boolean>(false);
    const [customDomain, setCustomDomain] = useState<string>('');
    const [domainStatus, setDomainStatus] = useState<DomainStatus>(DomainStatus.Idle);
    const [domainErrorMessage, setDomainErrorMessage] = useState<string>('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files && event.target.files.length > 0) {
            setFiles(Array.from(event.target.files));
            setStatus(AppStatus.FilesSelected);
            setErrorMessage('');
        }
    };

    const handlePublish = useCallback(async () => {
        if (files.length === 0) {
            setErrorMessage('No files selected.');
            setStatus(AppStatus.Error);
            return;
        }

        setStatus(AppStatus.Publishing);
        await new Promise(res => setTimeout(res, 1000)); // Simulate processing time

        try {
            const rootDir = files[0].webkitRelativePath.split('/')[0];
            const assetMap = new Map<string, string>();

            files.forEach(file => {
                const relativePath = file.webkitRelativePath.substring(rootDir.length + 1);
                const blobUrl = URL.createObjectURL(file);
                assetMap.set(relativePath, blobUrl);
            });

            const indexFile = files.find(f => f.webkitRelativePath.substring(rootDir.length + 1) === 'index.html');
            if (!indexFile) {
                throw new Error('An "index.html" file was not found in the root of the uploaded folder.');
            }

            const htmlContent = await indexFile.text();
            const parser = new DOMParser();
            const doc = parser.parseFromString(htmlContent, 'text/html');

            const elementsToUpdate = doc.querySelectorAll('[src], [href]');
            elementsToUpdate.forEach(el => {
                const src = el.getAttribute('src');
                const href = el.getAttribute('href');

                const path = src || href;
                if (path && !path.startsWith('http') && !path.startsWith('//') && !path.startsWith('#') && !path.startsWith('data:')) {
                    const resolvedUrl = assetMap.get(path);
                    if (resolvedUrl) {
                        if (src) el.setAttribute('src', resolvedUrl);
                        if (href) el.setAttribute('href', resolvedUrl);
                    }
                }
            });

            const finalHtml = new Blob([doc.documentElement.outerHTML], { type: 'text/html' });
            const url = URL.createObjectURL(finalHtml);
            setHostedUrl(url);
            setStatus(AppStatus.Published);
        } catch (error: any) {
            setErrorMessage(error.message || 'An unexpected error occurred during publishing.');
            setStatus(AppStatus.Error);
        }
    }, [files]);
    
    const handleLinkDomain = useCallback(async () => {
        if (!customDomain || !/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(customDomain)) {
            setDomainErrorMessage('Please enter a valid domain name.');
            setDomainStatus(DomainStatus.Error);
            setTimeout(() => {
                setDomainStatus(DomainStatus.Idle);
                setDomainErrorMessage('');
            }, 3000);
            return;
        }
    
        setDomainStatus(DomainStatus.Linking);
        setDomainErrorMessage('');
    
        await new Promise(res => setTimeout(res, 1500));
    
        if (customDomain === 'error.com') {
            setDomainErrorMessage('This domain could not be linked. Please try another.');
            setDomainStatus(DomainStatus.Error);
            setTimeout(() => {
                setDomainStatus(DomainStatus.Idle);
            }, 3000);
        } else {
            setDomainStatus(DomainStatus.Linked);
        }
    }, [customDomain]);

    const copyToClipboard = () => {
        navigator.clipboard.writeText(hostedUrl);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

    const resetState = () => {
        setStatus(AppStatus.Idle);
        setFiles([]);
        setHostedUrl('');
        setErrorMessage('');
        setIsCopied(false);
        setCustomDomain('');
        setDomainStatus(DomainStatus.Idle);
        setDomainErrorMessage('');
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const renderContent = () => {
        switch (status) {
            case AppStatus.Idle:
                return <IdleView onClick={() => fileInputRef.current?.click()} />;
            case AppStatus.FilesSelected:
                return <FilesSelectedView files={files} onPublish={handlePublish} onCancel={resetState} />;
            case AppStatus.Publishing:
                return <PublishingView />;
            case AppStatus.Published:
                return <PublishedView 
                    url={hostedUrl} 
                    isCopied={isCopied} 
                    onCopy={copyToClipboard} 
                    onNewUpload={resetState}
                    customDomain={customDomain}
                    onCustomDomainChange={setCustomDomain}
                    onLinkDomain={handleLinkDomain}
                    domainStatus={domainStatus}
                    domainErrorMessage={domainErrorMessage}
                />;
            case AppStatus.Error:
                return <ErrorView message={errorMessage} onRetry={resetState} />;
            default:
                return null;
        }
    };

    return (
        <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 font-sans">
            <div className="w-full max-w-2xl mx-auto">
                <Header />
                <main className="mt-8 bg-slate-800/50 rounded-2xl shadow-2xl shadow-slate-950/50 border border-slate-700 backdrop-blur-sm">
                    <div className="p-8 md:p-12">
                        {renderContent()}
                    </div>
                </main>
                <Footer />
            </div>
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                className="hidden"
                // @ts-ignore
                webkitdirectory="true"
                directory="true"
            />
        </div>
    );
};


const Header: React.FC = () => (
    <header className="text-center">
        <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-cyan-400 to-fuchsia-500 text-transparent bg-clip-text">
            Static Site Publisher
        </h1>
        <p className="text-slate-400 mt-3 text-lg">
            Instantly host your static website. Free, fast, and entirely in your browser.
        </p>
    </header>
);

const Footer: React.FC = () => (
    <footer className="text-center mt-8">
        <p className="text-slate-500 text-sm">
            Powered by client-side magic. No files are ever uploaded to a server.
        </p>
    </footer>
);


const IdleView: React.FC<{ onClick: () => void }> = ({ onClick }) => (
    <div className="text-center flex flex-col items-center">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-cyan-500 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-cyan-500/20 mb-6">
            <UploadCloudIcon className="w-10 h-10 text-white" />
        </div>
        <h2 className="text-2xl font-semibold text-slate-100">Upload Your Project Folder</h2>
        <p className="text-slate-400 mt-2 max-w-md mx-auto">
            Select the folder containing your website's <code className="bg-slate-700 text-cyan-300 px-1.5 py-0.5 rounded text-sm">index.html</code>, CSS, and JavaScript files.
        </p>
        <button
            onClick={onClick}
            className="mt-8 bg-cyan-500 hover:bg-cyan-400 text-white font-bold py-3 px-8 rounded-full transition-all duration-300 transform hover:scale-105 shadow-lg shadow-cyan-500/30"
        >
            Select Folder
        </button>
    </div>
);


const FilesSelectedView: React.FC<{ files: File[]; onPublish: () => void, onCancel: () => void }> = ({ files, onPublish, onCancel }) => (
    <div>
        <h3 className="text-xl font-semibold text-center text-slate-100 mb-4">Files Ready for Publishing</h3>
        <div className="bg-slate-900/50 rounded-lg p-4 max-h-60 overflow-y-auto border border-slate-700">
            <ul className="space-y-2">
                {files.slice(0, 100).map((file, index) => ( // Show max 100 files for performance
                    <li key={index} className="flex items-center text-slate-300 text-sm">
                        <FileIcon className="w-4 h-4 mr-3 text-slate-500" />
                        <span className="truncate">{file.webkitRelativePath}</span>
                    </li>
                ))}
                {files.length > 100 && <li className="text-slate-400 text-sm">...and {files.length-100} more files.</li>}
            </ul>
        </div>
        <div className="flex justify-center items-center gap-4 mt-8">
             <button
                onClick={onCancel}
                className="bg-slate-600 hover:bg-slate-500 text-white font-bold py-3 px-8 rounded-full transition-all duration-300"
            >
                Cancel
            </button>
            <button
                onClick={onPublish}
                className="bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold py-3 px-8 rounded-full transition-all duration-300 transform hover:scale-105 shadow-lg shadow-fuchsia-500/30"
            >
                Publish Site
            </button>
        </div>
    </div>
);

const PublishingView: React.FC = () => (
    <div className="text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-cyan-400 mx-auto"></div>
        <h3 className="text-2xl font-semibold text-slate-100 mt-6">Publishing Your Site...</h3>
        <p className="text-slate-400 mt-2">Processing files and generating your unique link.</p>
    </div>
);


const PublishedView: React.FC<{
    url: string;
    isCopied: boolean;
    onCopy: () => void;
    onNewUpload: () => void;
    customDomain: string;
    onCustomDomainChange: (domain: string) => void;
    onLinkDomain: () => void;
    domainStatus: DomainStatus;
    domainErrorMessage: string;
}> = ({
    url,
    isCopied,
    onCopy,
    onNewUpload,
    customDomain,
    onCustomDomainChange,
    onLinkDomain,
    domainStatus,
    domainErrorMessage
}) => {
    const isLinking = domainStatus === DomainStatus.Linking;
    const isLinked = domainStatus === DomainStatus.Linked;
    const hasError = domainStatus === DomainStatus.Error;

    return (
        <div className="text-center">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-green-500 to-teal-400 flex items-center justify-center shadow-lg shadow-green-500/20 mb-6 mx-auto">
                <CheckCircleIcon className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-semibold text-slate-100">Your Site is Live!</h2>
            <p className="text-slate-400 mt-2">Anyone with this link can view your site. It remains active for this session.</p>
            <div className="mt-6 flex items-center bg-slate-900/50 rounded-full border border-slate-700 p-2 max-w-full">
                <LinkIcon className="w-5 h-5 text-slate-400 mx-3 flex-shrink-0" />
                <input
                    type="text"
                    readOnly
                    value={url}
                    className="bg-transparent text-slate-300 w-full truncate focus:outline-none"
                />
                <button
                    onClick={onCopy}
                    className="bg-slate-700 hover:bg-slate-600 text-white font-semibold py-2 px-4 rounded-full transition-colors duration-200 flex items-center flex-shrink-0 ml-2"
                >
                    {isCopied ? <CheckCircleIcon className="w-5 h-5 text-green-400" /> : <CopyIcon className="w-5 h-5" />}
                    <span className="ml-2">{isCopied ? 'Copied!' : 'Copy'}</span>
                </button>
            </div>
            
            <div className="my-8 border-b border-slate-700/50"></div>

            <div>
                <h3 className="text-xl font-semibold text-slate-100">Link a Custom Domain</h3>
                <p className="text-slate-400 mt-1 text-sm">Give your site a professional address. (Simulation)</p>
                <div className="mt-4 flex items-center bg-slate-900/50 rounded-full border border-slate-700 p-2 max-w-full focus-within:ring-2 focus-within:ring-fuchsia-500 transition-all duration-200">
                    <GlobeIcon className="w-5 h-5 text-slate-400 mx-3 flex-shrink-0" />
                    <input
                        type="text"
                        placeholder="e.g., your-domain.com"
                        value={customDomain}
                        onChange={(e) => onCustomDomainChange(e.target.value)}
                        disabled={isLinking || isLinked}
                        className="bg-transparent text-slate-300 w-full focus:outline-none disabled:opacity-50"
                        aria-label="Custom domain name"
                    />
                    <button
                        onClick={onLinkDomain}
                        disabled={isLinking || isLinked || !customDomain}
                        className="bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-semibold py-2 px-4 rounded-full transition-all duration-200 flex items-center justify-center flex-shrink-0 ml-2 w-24 h-10"
                    >
                        {isLinking ? (
                            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                        ) : isLinked ? (
                            <CheckCircleIcon className="w-5 h-5" />
                        ) : (
                            <span>Link</span>
                        )}
                    </button>
                </div>
                {hasError && (
                    <p className="text-red-400 text-sm mt-2 ml-4 text-left">{domainErrorMessage}</p>
                )}
                {isLinked && (
                    <div className="mt-4 text-center bg-green-900/30 text-green-300 text-sm rounded-lg p-3 border border-green-500/30">
                        <p>Successfully linked <span className="font-bold">{customDomain}</span>! Your site is now live at this address.</p>
                    </div>
                )}
            </div>

            <div className="flex justify-center items-center gap-4 mt-8">
                <button
                    onClick={onNewUpload}
                    className="bg-slate-600 hover:bg-slate-500 text-white font-bold py-3 px-8 rounded-full transition-all duration-300"
                >
                    Publish Another Site
                </button>
                <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-cyan-500 hover:bg-cyan-400 text-white font-bold py-3 px-8 rounded-full transition-all duration-300 transform hover:scale-105 shadow-lg shadow-cyan-500/30 inline-flex items-center"
                >
                    Open Site <ExternalLinkIcon className="w-5 h-5 ml-2" />
                </a>
            </div>
        </div>
    );
};

const ErrorView: React.FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => (
    <div className="text-center">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-red-600 to-orange-500 flex items-center justify-center shadow-lg shadow-red-500/20 mb-6 mx-auto">
            <AlertTriangleIcon className="w-10 h-10 text-white" />
        </div>
        <h2 className="text-2xl font-semibold text-slate-100">Publishing Failed</h2>
        <p className="text-red-400 bg-red-900/30 rounded-md p-3 mt-4 text-sm border border-red-500/50">
            {message}
        </p>
        <button
            onClick={onRetry}
            className="mt-8 bg-cyan-500 hover:bg-cyan-400 text-white font-bold py-3 px-8 rounded-full transition-all duration-300 transform hover:scale-105 shadow-lg shadow-cyan-500/30"
        >
            Try Again
        </button>
    </div>
);

export default App;
