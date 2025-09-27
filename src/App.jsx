import React, { useState, useEffect, useCallback, useMemo } from 'react';
import * as pdfjs from 'pdfjs-dist/build/pdf.mjs';

// Set the worker path using a reliable CDN link for stability
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'; 

const BATCH_SIZE = 10;
const API_BASE_URL = 'http://localhost:5000';

// --- CCM Colors and Themes ---
const CCM_COLORS = {
    primary: '#006600',     // CCM Green
    secondary: '#FF0000',   // CCM Red
    accent: '#FFFF00',      // CCM Yellow
    lightGreen: '#E6F2E6',
    lightRed: '#FFE6E6',
    lightYellow: '#FFFDE6',
    darkGreen: '#004400',
    darkRed: '#CC0000'
};

// --- Utility Functions (unchanged) ---

const fileToDataURL = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

const convertPdfToImageBlobs = async (pdfFile) => {
    const data = await pdfFile.arrayBuffer();
    const loadingTask = pdfjs.getDocument({ data: data });
    const pdf = await loadingTask.promise;
    
    const imageBlobs = [];
    const scale = 3.0;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: scale });
        
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        
        const renderContext = {
            canvasContext: context,
            viewport: viewport
        };
        
        await page.render(renderContext).promise;
        const blob = await new Promise(resolve => {
            canvas.toBlob(resolve, 'image/jpeg', 0.9);
        });
        imageBlobs.push(blob);
    }
    
    canvas.remove();
    return imageBlobs;
};

// --- CCM-Themed Components ---

const Loader = ({ message }) => (
    <div className="flex flex-col items-center justify-center p-8 bg-white/90 rounded-xl shadow-2xl border-2 border-green-300">
        <div className="relative">
            <svg className="animate-spin h-12 w-12 text-green-600 mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                <span className="text-2xl">🇹🇿</span>
            </div>
        </div>
        <p className="text-gray-700 font-medium text-center">{message}</p>
        <div className="mt-2 flex space-x-1">
            <div className="w-2 h-2 bg-green-600 rounded-full animate-bounce"></div>
            <div className="w-2 h-2 bg-red-600 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
            <div className="w-2 h-2 bg-yellow-500 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
        </div>
    </div>
);

const StatusChip = ({ status }) => {
    const getStatusConfig = (status) => {
        const configs = {
            'PENDING': { color: 'bg-yellow-100 text-yellow-800 border-yellow-300', icon: '⏳', text: 'Inayoswa' },
            'PROCESSING': { color: 'bg-green-100 text-green-800 border-green-300 animate-pulse', icon: '⚙️', text: 'Inachambuliwa' },
            'COMPLETED': { color: 'bg-green-200 text-green-900 border-green-400', icon: '✅', text: 'Imekamilika' },
            'ERROR': { color: 'bg-red-100 text-red-800 border-red-300', icon: '❌', text: 'Hitilafu' }
        };
        return configs[status] || configs['PENDING'];
    };

    const config = getStatusConfig(status);

    return (
        <span className={`inline-flex items-center px-3 py-1 text-xs font-bold rounded-full border ${config.color}`}>
            {config.icon} <span className="ml-1">{config.text}</span>
        </span>
    );
};

const BatchCard = ({ batch, onProcess, processingBatchId }) => {
    const isProcessing = processingBatchId === batch.id;
    const isDisabled = batch.status === 'COMPLETED' || isProcessing;
    const fileCount = batch.fileObjects ? batch.fileObjects.length : 0;
    const pageRange = fileCount === 1 ? `Kurasa ${batch.startIndex}` : `Kurasa ${batch.startIndex}-${batch.endIndex}`;
    
    return (
        <div className={`flex flex-col bg-white rounded-xl shadow-lg hover:shadow-xl transition duration-300 border-2 ${
            batch.status === 'COMPLETED' ? 'border-green-300' : 'border-gray-200'
        } hover:border-green-400`}>
            <div className="relative h-32 w-full overflow-hidden rounded-t-xl bg-gradient-to-br from-green-50 to-red-50">
                {batch.thumbnail ? (
                    <img 
                        src={batch.thumbnail} 
                        alt={`Thumbnail for ${pageRange}`} 
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="flex items-center justify-center h-full text-gray-500 text-sm">
                        <span className="text-4xl">📄</span>
                    </div>
                )}
                <div className="absolute top-2 left-2">
                    <StatusChip status={batch.status} />
                </div>
                <div className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded-full">
                    {fileCount} {fileCount === 1 ? 'faili' : 'faili'}
                </div>
            </div>
            <div className="p-4 flex flex-col flex-grow">
                <h3 className="text-lg font-bold text-gray-800 mb-1 flex items-center">
                    {batch.id === 0 ? "Picha Moja" : `Kikundi #${batch.id}`}
                    <span className="ml-2 text-sm bg-gradient-to-r from-green-600 to-red-600 text-white px-2 py-1 rounded-full">
                        🇹🇿
                    </span>
                </h3>
                <p className="text-sm text-green-600 font-semibold mb-2">{pageRange}</p>
                <p className="text-xs text-gray-500 mb-4">
                    Ime na faili {fileCount} za uchambuzi.
                </p>
                
                <div className="mt-auto">
                    <button
                        onClick={() => onProcess(batch)}
                        disabled={isDisabled}
                        className={`w-full py-3 px-4 rounded-lg text-white font-bold transition-all duration-200 shadow-md
                            ${isDisabled
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-green-600 to-red-600 hover:from-green-700 hover:to-red-700 hover:shadow-lg transform hover:scale-105 focus:outline-none focus:ring-4 focus:ring-green-500 focus:ring-opacity-50'
                            }`}
                    >
                        {isProcessing ? (
                            <span className="flex items-center justify-center">
                                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Inachambuliwa...
                            </span>
                        ) : (batch.status === 'COMPLETED' ? '📊 Imekamilika' : '🔍 Anza Uchambuzi')}
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Dynamic Legends Component ---
const LegendsSection = ({ batches, completionPercentage }) => {
    const [activeLegend, setActiveLegend] = useState('all');
    
    const legendData = {
        status: [
            { label: 'Inayoswa', color: 'bg-yellow-400', count: batches.filter(b => b.status === 'PENDING').length },
            { label: 'Inachambuliwa', color: 'bg-green-500', count: batches.filter(b => b.status === 'PROCESSING').length },
            { label: 'Imekamilika', color: 'bg-green-600', count: batches.filter(b => b.status === 'COMPLETED').length },
            { label: 'Hitilafu', color: 'bg-red-500', count: batches.filter(b => b.status === 'ERROR').length }
        ],
        performance: [
            { label: 'Kasi ya Uchambuzi', value: 'High', color: 'from-green-400 to-green-600' },
            { label: 'Usahihi wa AI', value: '98%', color: 'from-blue-400 to-blue-600' },
            { label: 'Ufanisi wa Mfumo', value: 'Excellent', color: 'from-purple-400 to-purple-600' }
        ]
    };

    return (
        <div className="bg-gradient-to-br from-green-50 via-white to-red-50 rounded-2xl shadow-2xl border-2 border-green-200 p-6 mb-8">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6">
                <div>
                    <h2 className="text-2xl font-bold bg-gradient-to-r from-green-600 to-red-600 bg-clip-text text-transparent">
                        📊 Viashiria vya Uchambuzi
                    </h2>
                    <p className="text-gray-600 mt-1">Onyesho la mchakato wote wa uchambuzi wa nyaraka</p>
                </div>
                
                <div className="flex space-x-2 mt-4 lg:mt-0">
                    {['all', 'status', 'performance'].map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveLegend(tab)}
                            className={`px-4 py-2 rounded-full font-semibold text-sm transition-all ${
                                activeLegend === tab 
                                    ? 'bg-green-600 text-white shadow-lg' 
                                    : 'bg-white text-gray-600 border border-green-200 hover:bg-green-50'
                            }`}
                        >
                            {tab === 'all' ? 'Zote' : tab === 'status' ? 'Hali' : 'Utendaji'}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Progress Section */}
                <div className="bg-white rounded-xl p-6 border-2 border-green-100 shadow-lg">
                    <h3 className="font-bold text-lg text-gray-800 mb-4 flex items-center">
                        <span className="text-2xl mr-2">📈</span>
                        Maendeleo ya Uchambuzi
                    </h3>
                    <div className="space-y-4">
                        <div>
                            <div className="flex justify-between text-sm font-semibold text-gray-600 mb-1">
                                <span>Ukomplimenti wa Mchakato</span>
                                <span>{completionPercentage}%</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-4">
                                <div 
                                    className="bg-gradient-to-r from-green-500 to-red-500 h-4 rounded-full transition-all duration-500 ease-out"
                                    style={{ width: `${completionPercentage}%` }}
                                ></div>
                            </div>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4 text-center">
                            <div className="bg-green-50 p-3 rounded-lg border border-green-200">
                                <div className="text-2xl font-bold text-green-600">{batches.length}</div>
                                <div className="text-xs text-gray-600">Jumla ya Vikundi</div>
                            </div>
                            <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                                <div className="text-2xl font-bold text-blue-600">
                                    {batches.reduce((sum, batch) => sum + (batch.fileObjects?.length || 0), 0)}
                                </div>
                                <div className="text-xs text-gray-600">Jumla ya Faili</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Status/Performance Legends */}
                <div className="bg-white rounded-xl p-6 border-2 border-red-100 shadow-lg">
                    <h3 className="font-bold text-lg text-gray-800 mb-4 flex items-center">
                        <span className="text-2xl mr-2">🎯</span>
                        {activeLegend === 'status' ? 'Hali za Vikundi' : 'Vipimo vya Utendaji'}
                    </h3>
                    
                    <div className="space-y-3">
                        {(activeLegend === 'all' || activeLegend === 'status') && legendData.status.map((item, index) => (
                            <div key={item.label} className="flex items-center justify-between p-2 hover:bg-gray-50 rounded-lg">
                                <div className="flex items-center">
                                    <div className={`w-4 h-4 rounded-full ${item.color} mr-3`}></div>
                                    <span className="font-medium text-gray-700">{item.label}</span>
                                </div>
                                <span className="bg-gray-100 text-gray-800 px-2 py-1 rounded-full text-sm font-bold">
                                    {item.count}
                                </span>
                            </div>
                        ))}
                        
                        {(activeLegend === 'all' || activeLegend === 'performance') && legendData.performance.map((item, index) => (
                            <div key={item.label} className="flex items-center justify-between p-2 hover:bg-gray-50 rounded-lg">
                                <span className="font-medium text-gray-700">{item.label}</span>
                                <span className={`bg-gradient-to-r ${item.color} text-white px-3 py-1 rounded-full text-sm font-bold`}>
                                    {item.value}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* CCM Motto Banner */}
            <div className="mt-6 bg-gradient-to-r from-green-600 via-yellow-500 to-red-600 rounded-lg p-4 text-center">
                <p className="text-white font-bold text-lg">
                    "Uhuru na Umoja - Kuelekea Maendeleo Endelevu"
                </p>
                <p className="text-white/90 text-sm mt-1">
                    Chama Cha Mapinduzi - Teknolojia kwa Maendeleo ya Taifa
                </p>
            </div>
        </div>
    );
};

// --- Main Application Component ---

const App = () => {
    const [batches, setBatches] = useState([]);
    const [fileName, setFileName] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [processingBatchId, setProcessingBatchId] = useState(null);

    const handleFiles = useCallback(async (selectedFiles) => {
        setError(null);
        setBatches([]);
        setFileName('');
        if (!selectedFiles || selectedFiles.length === 0) return;

        const filesArray = Array.from(selectedFiles);
        const firstFile = filesArray[0];
        let imageBlobs = [];

        setIsLoading(true);
        
        try {
            if (firstFile.type === 'application/pdf') {
                setFileName(firstFile.name);
                imageBlobs = await convertPdfToImageBlobs(firstFile);
            } else {
                const imageFiles = filesArray.filter(f => f.type.startsWith('image/'));
                if (imageFiles.length === 0) {
                    setError("Aina faili haizui. Tafadhali weka faili za PDF au picha (JPEG, PNG).");
                    setIsLoading(false);
                    return;
                }
                setFileName(`${imageFiles.length} Picha`);
                imageBlobs = imageFiles;
            }

            const newBatches = [];
            const totalImages = imageBlobs.length;
            
            for (let i = 0; i < totalImages; i += BATCH_SIZE) {
                const batchFiles = imageBlobs.slice(i, i + BATCH_SIZE);
                const thumbnail = await fileToDataURL(batchFiles[0]);

                newBatches.push({
                    id: newBatches.length + 1,
                    fileObjects: batchFiles,
                    startIndex: i + 1,
                    endIndex: Math.min(i + BATCH_SIZE, totalImages),
                    thumbnail: thumbnail,
                    status: 'PENDING',
                });
            }
            setBatches(newBatches);

        } catch (err) {
            console.error("File Handling Error:", err);
            setError(`Hitilafu katika usindikaji wa faili: ${err.message}.`);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const processBatch = useCallback(async (batch) => {
        setProcessingBatchId(batch.id);
        setError(null);

        setBatches(currentBatches => currentBatches.map(b => 
            b.id === batch.id ? { ...b, status: 'PROCESSING' } : b
        ));

        try {
            const formData = new FormData();
            formData.append('downloadName', `${fileName}_Kikundi_${batch.id}`);

            if (batch.fileObjects && batch.fileObjects.length > 0) {
                batch.fileObjects.forEach((fileBlob, index) => {
                    formData.append('files', fileBlob, `kurasa_${batch.startIndex + index}.jpeg`);
                });
            } else {
                 throw new Error("Kikundi haki faili. Hakuna faili za kusindika.");
            }

            const response = await fetch(`${API_BASE_URL}/upload`, {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(errorText || `Hitilafu ya seva ya uchambuzi (${response.status})`);
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${fileName}_Kikundi_${batch.id}_${new Date().toISOString().substring(0, 10)}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            
            setBatches(currentBatches => currentBatches.map(b => 
                b.id === batch.id ? { ...b, status: 'COMPLETED' } : b
            ));

        } catch (err) {
            console.error("Batch Processing Failed:", err);
            setError(`Uchambuzi wa Kikundi ${batch.id} Umeshindwa: ${err.message}`);
            setBatches(currentBatches => currentBatches.map(b => 
                b.id === batch.id ? { ...b, status: 'ERROR' } : b
            ));
        } finally {
            setProcessingBatchId(null);
        }
    }, [fileName]);

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.add('border-green-500', 'bg-green-50');
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.remove('border-green-500', 'bg-green-50');
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.remove('border-green-500', 'bg-green-50');
        handleFiles(e.dataTransfer.files);
    };

    const completionPercentage = useMemo(() => {
        if (batches.length === 0) return 0;
        const completedCount = batches.filter(b => b.status === 'COMPLETED').length;
        return Math.round((completedCount / batches.length) * 100);
    }, [batches]);

    return (
        <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-red-50 p-4 sm:p-8 font-sans">
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
                * { font-family: 'Inter', sans-serif; }
                
                .ccm-header {
                    background: linear-gradient(135deg, ${CCM_COLORS.primary} 0%, ${CCM_COLORS.secondary} 100%);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                    background-clip: text;
                }
                
                .ccm-border {
                    border-image: linear-gradient(45deg, ${CCM_COLORS.primary}, ${CCM_COLORS.secondary}) 1;
                }
            `}</style>
            
            <header className="text-center mb-10 relative">
                <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-2">
                    <span className="text-4xl">🇹🇿</span>
                </div>
                <h1 className="text-5xl font-extrabold ccm-header mb-3">
                    Chama Cha Mapinduzi
                </h1>
                <h2 className="text-3xl font-bold text-gray-800 mb-2">
                    Mfumo wa Uchambuzi wa Nyaraka
                </h2>
                <p className="text-gray-600 text-lg max-w-2xl mx-auto">
                    Uchambuzi wa kina kwa kutumia akili bandia kwa maendeleo ya Taifa
                </p>
                
                {/* CCM Flag Colors Banner */}
                <div className="flex justify-center mt-4">
                    <div className="flex h-2 w-64 rounded-full overflow-hidden shadow-lg">
                        <div className="flex-1 bg-green-600"></div>
                        <div className="flex-1 bg-yellow-500"></div>
                        <div className="flex-1 bg-yellow-500"></div>
                        <div className="flex-1 bg-black"></div>
                        <div className="flex-1 bg-blue-600"></div>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto">
                {/* File Upload Area */}
                <div 
                    className="border-4 border-dashed border-green-300 rounded-2xl p-8 text-center cursor-pointer mb-8 transition-all duration-300 bg-white/80 hover:bg-green-50/80 backdrop-blur-sm"
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => document.getElementById('file-input').click()}
                >
                    {isLoading ? (
                        <Loader message={`Inabadilisha ${fileName} kuwa vikundi vya picha kwenye kivinjari chako. Huu unaweza kuchukua muda kwa PDF kubwa...`} />
                    ) : (
                        <>
                            <div className="text-6xl mb-4">📋</div>
                            <p className="text-xl font-bold text-gray-800 mb-2">
                                Buruta na uangushe faili hapa, au bofya kuchagua
                            </p>
                            <p className="text-gray-600 mb-4">
                                Inasaidia: <strong>PDF</strong> (Ubadilishaji kwenye kivinjari) & <strong>Picha</strong> (JPG, PNG, faili nyingi zinaruhusiwa)
                            </p>
                            <div className="flex justify-center space-x-2 mt-4">
                                <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-semibold">🇹🇿 Taifa Jukumu Letu</span>
                                <span className="bg-red-100 text-red-800 px-3 py-1 rounded-full text-sm font-semibold">🔒 Usalama wa Juu</span>
                            </div>
                            <input
                                id="file-input"
                                type="file"
                                accept="application/pdf,image/jpeg,image/png"
                                multiple
                                onChange={(e) => handleFiles(e.target.files)}
                                className="hidden"
                            />
                        </>
                    )}
                </div>

                {/* Error Display */}
                {error && (
                    <div className="bg-red-100 border-l-4 border-red-500 text-red-800 p-4 rounded-lg mb-8 shadow-lg" role="alert">
                        <p className="font-bold flex items-center">
                            <span className="text-xl mr-2">⚠️</span>
                            Hitilafu Imetokea
                        </p>
                        <p className="text-sm mt-1">{error}</p>
                    </div>
                )}
                
                {/* Dynamic Legends Section */}
                {batches.length > 0 && !isLoading && (
                    <LegendsSection batches={batches} completionPercentage={completionPercentage} />
                )}
                
                {/* Batch Display Area */}
                {batches.length > 0 && !isLoading && (
                    <div className="bg-white/90 backdrop-blur-sm rounded-2xl shadow-2xl border-2 border-green-200 p-6">
                        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 border-b border-green-100 pb-4">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-800 flex items-center">
                                    <span className="text-3xl mr-2">📁</span>
                                    Hakiki Vikundi vya Nyaraka
                                </h2>
                                <p className="text-gray-600 mt-1">
                                    Nyaraka: <span className="font-semibold text-green-600">{fileName}</span>
                                </p>
                            </div>
                            <div className="flex items-center space-x-4 mt-4 lg:mt-0">
                                <div className="text-center bg-gradient-to-br from-green-500 to-red-500 text-white p-3 rounded-xl shadow-lg">
                                    <div className="text-xs font-semibold uppercase opacity-90">Maendeleo</div>
                                    <div className="text-3xl font-black">{completionPercentage}%</div>
                                </div>
                            </div>
                        </div>

                        {/* Batch Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                            {batches.map((batch) => (
                                <BatchCard 
                                    key={batch.id} 
                                    batch={batch} 
                                    onProcess={processBatch} 
                                    processingBatchId={processingBatchId}
                                />
                            ))}
                        </div>

                        {/* Footer Motto */}
                        <div className="mt-8 text-center border-t border-green-100 pt-6">
                            <p className="text-gray-700 font-semibold italic">
                                "Kazi ni Kazi - Uchambuzi wa Kitaalamu kwa Maamuzi Bora"
                            </p>
                        </div>
                    </div>
                )}
            </main>

            {/* CCM Footer */}
            <footer className="text-center mt-12 pb-8">
                <div className="bg-gradient-to-r from-green-600 to-red-600 text-white p-4 rounded-2xl shadow-2xl max-w-2xl mx-auto">
                    <p className="font-bold text-lg">Chama Cha Mapinduzi - Mfumo wa Uchambuzi wa Nyaraka</p>
                    <p className="text-white/90 text-sm mt-1">Teknolojia ya Kisasa kwa Maendeleo ya Tanzania</p>
                </div>
            </footer>
        </div>
    );
};

export default App;