const fs = require("fs");
const path = require("path");
const markdownIt = require("markdown-it");
const crypto = require("crypto");

module.exports = function (eleventyConfig) {
    const projectConfigPath = path.join(__dirname, "src", "projects", "projects.json");
    let projectOrder = [];

    try {
        const config = JSON.parse(fs.readFileSync(projectConfigPath, "utf8"));
        if (Array.isArray(config.projectOrder)) {
            projectOrder = config.projectOrder;
        }
    } catch (error) {
        console.warn("Could not load project order from src/projects/projects.json:", error.message);
    }

    const projectOrderMap = new Map(projectOrder.map((fileName, index) => [fileName, index]));

    // Appends a content hash, so CSS/JS can be cached "forever" and still update instantly
    eleventyConfig.addFilter("assetUrl", (url) => {
        const file = path.join(__dirname, "src", url);
        const hash = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 10);
        return `${url}?v=${hash}`;
    });

    const md = new markdownIt({
        html: true,
        breaks: true,
        linkify: true
    });

    eleventyConfig.addFilter("markdown", (content) => {
        if (!content) return "";
        return md.renderInline(content);
    });

    // Inline markdown without links, for use inside clickable cards
    eleventyConfig.addFilter("markdownPlain", (content) => {
        if (!content) return "";
        return md.renderInline(content).replace(/<a\b[^>]*>(.*?)<\/a>/gi, "$1");
    });

    eleventyConfig.addFilter("slugify", (value) =>
        String(value).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    );

    eleventyConfig.addFilter("countItems", (groups) =>
        groups.reduce((total, group) => total + group.items.length, 0)
    );

    eleventyConfig.addFilter("projectCategories", (projects) =>
        [...new Set(projects.map((project) => project.data.category).filter(Boolean))]
    );

    eleventyConfig.addFilter("pad", (value, length = 2) => String(value).padStart(length, "0"));

    // Turns every <img> in the output into a <picture> with AVIF + WebP in several sizes.
    // File names contain a content hash. Opt out per image with `eleventy:ignore`.
    eleventyConfig.addPlugin(async (config) => {
        const { eleventyImageTransformPlugin } = await import("@11ty/eleventy-img");
        config.addPlugin(eleventyImageTransformPlugin, {
            formats: ["avif", "webp"],
            widths: [480, 720, 960, 1440, 1920],
            urlPath: "/img/",
            // 4:4:4 chroma keeps text in screenshots and diagrams sharp
            sharpAvifOptions: { quality: 76, chromaSubsampling: "4:4:4" },
            sharpWebpOptions: { quality: 90, smartSubsample: true },
            htmlOptions: {
                imgAttributes: { loading: "lazy", decoding: "async" },
            },
        });
    });

    // Copy static assets
    eleventyConfig.addPassthroughCopy("src/index.css");
    eleventyConfig.addPassthroughCopy("src/images");
    eleventyConfig.addPassthroughCopy("src/fonts");
    eleventyConfig.addPassthroughCopy("src/main.js");
    eleventyConfig.addPassthroughCopy({ "node_modules/altcha/dist/main/altcha.min.js": "vendor/altcha.min.js" });
    eleventyConfig.addPassthroughCopy("src/favicon.svg");
    eleventyConfig.addPassthroughCopy("src/cv.pdf");
    eleventyConfig.addPassthroughCopy("src/favicon.ico");

    eleventyConfig.addCollection("projects", function(collectionApi) {
        return collectionApi.getFilteredByGlob("src/projects/content/*.md").sort((a, b) => {
            const aFileName = path.basename(a.inputPath);
            const bFileName = path.basename(b.inputPath);

            const aOrder = projectOrderMap.has(aFileName)
                ? projectOrderMap.get(aFileName)
                : Number.MAX_SAFE_INTEGER;
            const bOrder = projectOrderMap.has(bFileName)
                ? projectOrderMap.get(bFileName)
                : Number.MAX_SAFE_INTEGER;

            if (aOrder !== bOrder) {
                return aOrder - bOrder;
            }

            return aFileName.localeCompare(bFileName);
        });
    });

    eleventyConfig.addCollection("featuredProjects", function(collectionApi) {
        return collectionApi.getFilteredByGlob("src/projects/content/*.md")
            .filter((item) => item.data.featured)
            .sort((a, b) => {
                const aOrder = projectOrderMap.get(path.basename(a.inputPath)) ?? Number.MAX_SAFE_INTEGER;
                const bOrder = projectOrderMap.get(path.basename(b.inputPath)) ?? Number.MAX_SAFE_INTEGER;
                return aOrder - bOrder;
            });
    });

    return {
        templateFormats: ["njk", "md"],
        dir: {
            input: "src",
            output: "dist",
            includes: "_includes",
            data: "_data",
        },
    };
};
