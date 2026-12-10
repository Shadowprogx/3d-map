import { useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AlertTriangle, Building2 } from 'lucide-react';
import { CroppedCampus3DViewer } from './components/CroppedCampus3DViewer';
import { EastCapital3DExperience } from './components/EastCapital3DExperience';
import { isWebGL2Supported } from './utils/gmpQuota';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as
  | string
  | undefined;

type ViewMode = 'cropped3d' | 'google3d';

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('cropped3d');
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [webglAvailable] = useState(() => isWebGL2Supported());

  useEffect(() => {
    const handleQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  return (
    <div className="flex flex-col w-screen h-screen bg-zinc-950 overflow-hidden">
      {/* Required non-intrusive sticky quota banner for Demo Key quota limits */}
      {quotaExceeded && (
        <div
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm shrink-0"
          dir="ltr"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <main className="relative flex-1 w-full h-full min-h-0">
        {!webglAvailable ? (
          <div className="w-full h-full flex items-center justify-center p-6 text-center">
            <div className="max-w-lg rounded-2xl bg-zinc-900 border border-white/10 p-6 space-y-4">
              <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
              <h1 className="text-lg font-bold text-zinc-100">
                المتصفح لا يدعم WebGL2 المطلوب للخرائط ثلاثية الأبعاد
              </h1>
              <p className="text-sm text-zinc-400 leading-relaxed">
                يرجى فتح التطبيق في متصفح حديث مع تفعيل تسريع الرسوميات WebGL2
                لعرض المجسم ثلاثي الأبعاد للجامعة.
              </p>
              <div className="rounded-xl overflow-hidden border border-white/10 max-h-72">
                <img
                  src="/assets/aistudio/Screenshot_20261119_112731_37e65c04.jpg"
                  alt="معاينة مرجعية للموقع"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        ) : viewMode === 'cropped3d' ? (
          <CroppedCampus3DViewer
            onSwitchToGoogleMaps={
              GOOGLE_MAPS_API_KEY ? () => setViewMode('google3d') : undefined
            }
          />
        ) : !GOOGLE_MAPS_API_KEY ? (
          <div className="w-full h-full flex items-center justify-center p-6 text-center">
            <div className="max-w-md rounded-2xl bg-zinc-900 border border-white/10 p-6 space-y-3">
              <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
              <h1 className="text-lg font-bold text-zinc-100">
                مفتاح Google Maps Platform غير مهيأ
              </h1>
              <p className="text-sm text-zinc-400 leading-relaxed">
                يرجى تفعيل Google Maps Platform لتشغيل الخريطة الحية، أو العودة
                إلى مجسم الجامعة ثلاثي الأبعاد المقصوص.
              </p>
              <button
                type="button"
                onClick={() => setViewMode('cropped3d')}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
              >
                العودة للمجسم 3D المقصوص
              </button>
            </div>
          </div>
        ) : (
          <div className="relative w-full h-full">
            <APIProvider
              apiKey={GOOGLE_MAPS_API_KEY}
              version="beta"
              libraries={['maps3d', 'marker', 'places', 'elevation']}
              language="ar"
              region="EG"
            >
              <EastCapital3DExperience />
            </APIProvider>

            {/* Quick return button back to the cropped 3D raised-buildings maquette */}
            <button
              type="button"
              onClick={() => setViewMode('cropped3d')}
              className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 px-4 py-2 text-xs font-bold shadow-xl transition-colors cursor-pointer"
            >
              <Building2 className="w-4 h-4 shrink-0" />
              <span>العودة لمجسم الجامعة 3D المقصوص</span>
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
