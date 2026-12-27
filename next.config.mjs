// Next.js config. On Vercel the PDF route reads the sample form from disk at
// runtime, so the file must be included in that function's bundle.
/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    "/api/pdf": ["./public/forms/sample-job-application.pdf"],
  },
};

export default nextConfig;
