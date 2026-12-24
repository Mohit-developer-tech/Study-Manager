import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StudyOS — One Workspace. Every Goal.",
    short_name: "StudyOS",
    description:
      "Personal learning management and productivity OS for AI/ML, Cloud Computing, Web Development, DSA, MPSC, and GATE CSE.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0a0a0d",
    theme_color: "#6366f1",
    icons: [],
  };
}
