import type { Metadata } from "next";
import BlogDetailsClient from "./BlogDetailsClient";
import blogService from "../../../service/blogService";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "../../../lib/seo";

export async function generateStaticParams() {
    try {
        const res = await blogService.getAllBlogs();
        if (res?.data?.success && Array.isArray(res.data.data)) {
            const slugs = res.data.data.map((blog: any) => ({ slug: String(blog.slug) }));
            if (slugs.length > 0) return slugs;
        }
    } catch (error) {
        console.error("Failed to fetch blog static params:", error);
    }
    return [{ slug: "default" }];
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;

    try {
        const res = await blogService.getBlogBySlug(slug);
        const post = res?.data?.data || res?.data;
        if (post?.title) {
            const title = String(post.title);
            const description = String(
                post.excerpt ||
                    `Read "${title}" on the ${SITE_NAME} public finance insights blog.`,
            ).slice(0, 160);
            const image = post.image || DEFAULT_OG_IMAGE;

            return {
                title,
                description,
                alternates: {
                    canonical: `/blog-post/${slug}/`,
                },
                openGraph: {
                    type: "article",
                    title,
                    description,
                    url: `/blog-post/${slug}/`,
                    publishedTime: post.createdAt || post.date,
                    authors: [post.author || "NGF Secretariat"],
                    images: [{ url: image, alt: title }],
                },
                twitter: {
                    card: "summary_large_image",
                    title,
                    description,
                    images: [image],
                },
            };
        }
    } catch {
        // Fallback metadata when offline
    }

    return {
        title: "Public Finance Article",
        description: `Public financial management insights and state fiscal analysis from ${SITE_NAME}.`,
        alternates: {
            canonical: `/blog-post/${slug}/`,
        },
    };
}

export default async function BlogDetailsPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;

    let articleJsonLd: Record<string, any> | null = null;
    try {
        const res = await blogService.getBlogBySlug(slug);
        const post = res?.data?.data || res?.data;
        if (post?.title) {
            articleJsonLd = {
                "@context": "https://schema.org",
                "@type": "Article",
                headline: post.title,
                description: post.excerpt || post.title,
                image: post.image || `${SITE_URL}${DEFAULT_OG_IMAGE}`,
                datePublished: post.createdAt || post.date,
                dateModified: post.updatedAt || post.createdAt || post.date,
                author: {
                    "@type": "Organization",
                    name: post.author || "NGF Secretariat",
                },
                publisher: {
                    "@type": "Organization",
                    name: "Nigeria Governors' Forum (NGF)",
                    logo: {
                        "@type": "ImageObject",
                        url: `${SITE_URL}${DEFAULT_OG_IMAGE}`,
                    },
                },
                mainEntityOfPage: `${SITE_URL}/blog-post/${slug}/`,
            };
        }
    } catch {
        // Skip JSON-LD if offline
    }

    return (
        <>
            {articleJsonLd && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
                />
            )}
            <BlogDetailsClient params={params} />
        </>
    );
}