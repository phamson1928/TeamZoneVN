import { motion } from "framer-motion";
import { Apple, PlayCircle, Download, Globe } from "lucide-react";
import logo from "../assets/logo.png";
import { WEB_APP_URL } from "../config/links";

const CTA = () => {
  return (
    <section
      id="cta"
      className="py-28 relative overflow-hidden bg-slate-950 border-t border-slate-900"
    >
      {/* Background glow effects */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] bg-gradient-to-r from-primary/10 to-secondary/10 rounded-full blur-[130px] pointer-events-none"></div>

      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="bg-gradient-to-br from-slate-900/80 via-slate-900/40 to-slate-950/80 border border-slate-800/80 rounded-[40px] p-8 md:p-20 text-center shadow-2xl backdrop-blur-sm max-w-5xl mx-auto overflow-hidden relative"
        >
          {/* Neon corner gradients */}
          <div className="absolute top-0 right-0 -mr-24 -mt-24 w-72 h-72 bg-primary/10 rounded-full blur-[90px] pointer-events-none"></div>
          <div className="absolute bottom-0 left-0 -ml-24 -mb-24 w-72 h-72 bg-secondary/15 rounded-full blur-[90px] pointer-events-none"></div>

          {/* App Logo Display */}
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            className="inline-block mb-8"
          >
            <img
              src={logo}
              alt="TeamZoneVN App Logo"
              className="w-24 h-24 md:w-28 md:h-28 object-contain drop-shadow-[0_0_15px_rgba(37,99,255,0.2)]"
            />
          </motion.div>

          <h2 className="text-4xl md:text-6xl font-heading text-white mb-6 leading-none">
            SẴN SÀNG LEO <br className="sm:hidden" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-cyan-400 to-secondary">
              RANK CHƯA?
            </span>
          </h2>

          <p className="text-slate-300 font-body text-base md:text-lg mb-12 max-w-2xl mx-auto leading-relaxed">
            Gia nhập cộng đồng game thủ Việt Nam để kết bạn, ghép đội nhanh
            chóng và trò chuyện thời gian thực ngay hôm nay.
          </p>

          <div className="flex flex-col lg:flex-row flex-wrap justify-center items-center gap-4 max-w-5xl mx-auto">
            {/* Direct Web App Button */}
            <a
              href={WEB_APP_URL}
              target="_blank"
              rel="noreferrer"
              className="w-full lg:w-auto flex items-center justify-center gap-3.5 px-6 py-3.5 bg-gradient-to-r from-primary to-secondary text-white rounded-2xl transition-all font-body font-bold text-base group shadow-lg shadow-primary/25 border border-primary/30 hover:scale-[1.03] shrink-0"
            >
              <Globe className="w-8 h-8 group-hover:scale-110 transition-transform" />
              <div className="text-left">
                <div className="text-[10px] font-normal uppercase tracking-wider text-blue-100">
                  Dùng ngay trên trình duyệt
                </div>
                <div className="leading-none text-lg font-heading">
                  Mở Web App
                </div>
              </div>
            </a>

            {/* App Store Button */}
            <button
              type="button"
              disabled
              className="w-full lg:w-auto flex items-center justify-center gap-3.5 px-6 py-3.5 bg-white/90 text-slate-950 rounded-2xl font-body font-bold text-base group shadow-lg shrink-0 opacity-80 cursor-not-allowed"
            >
              <Apple className="w-8 h-8 group-hover:scale-105 transition-transform" />
              <div className="text-left">
                <div className="text-[10px] font-normal uppercase tracking-wider text-slate-500">
                  Coming soon
                </div>
                <div className="leading-none text-lg font-heading">
                  App Store
                </div>
              </div>
            </button>

            {/* Google Play Button */}
            <button
              type="button"
              disabled
              className="w-full lg:w-auto flex items-center justify-center gap-3.5 px-6 py-3.5 bg-slate-800 text-white rounded-2xl font-body font-bold text-base group shadow-lg border border-slate-700 opacity-80 cursor-not-allowed shrink-0"
            >
              <PlayCircle className="w-8 h-8 group-hover:scale-105 transition-transform" />
              <div className="text-left">
                <div className="text-[10px] font-normal uppercase tracking-wider text-slate-400">
                  Coming soon
                </div>
                <div className="leading-none text-lg font-heading">
                  Google Play
                </div>
              </div>
            </button>

            {/* Direct APK Download Button */}
            <a
              href="/teamzonevn.apk?download=release-1.0.2"
              download
              className="w-full lg:w-auto flex items-center justify-center gap-3.5 px-6 py-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl transition-all font-body font-bold text-base group shadow-lg border border-slate-800 hover:scale-[1.03] shrink-0"
            >
              <Download className="w-8 h-8 group-hover:scale-110 transition-transform text-primary" />
              <div className="text-left">
                <div className="text-[10px] font-normal uppercase tracking-wider text-slate-400">
                  Tải trực tiếp file
                </div>
                <div className="leading-none text-lg font-heading">
                  APK (Android)
                </div>
              </div>
            </a>
          </div>

          <p className="mt-10 text-xs text-slate-500 font-body tracking-wide">
            Miễn phí cho Android. Nếu mở từ Zalo, hãy chọn Mở bằng Chrome để tải APK.
          </p>
        </motion.div>
      </div>
    </section>
  );
};

export default CTA;
