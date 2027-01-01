import JsonLd from "@/components/site/JsonLd";
import Hero from "@/components/home/Hero";
import Tour from "@/components/home/Tour";
import FeatureIndex from "@/components/home/FeatureIndex";
import GetStarted from "@/components/home/GetStarted";
import Features from "@/components/home/Features";
import Capabilities from "@/components/home/Capabilities";
import CodeSample from "@/components/home/CodeSample";
import Comparison from "@/components/home/Comparison";
import { getLatestRelease } from "@/lib/github";

export const revalidate = 300;

export default async function HomePage() {
  const release = await getLatestRelease();

  return (
    <>
      <JsonLd />
      <Hero release={release} />
      <Tour />
      <FeatureIndex />
      <GetStarted />
      <Features />
      <Capabilities />
      <CodeSample />
      <Comparison />
    </>
  );
}
