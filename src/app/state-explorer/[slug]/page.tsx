import type { Metadata } from "next";
import { Box } from "@mui/material";
import StateExpenditurePage from "../../../components/StateDescription";
import StateExpenditurePageTwo from "../../../components/stateGraph";
import budgetService from "../../../service/budgetService";
import {
    formatStateSlugTitle,
    SITE_NAME,
    SITE_URL,
    STATE_SLUGS,
} from "../../../lib/seo";

export function generateStaticParams() {
    return [...STATE_SLUGS, "default"].map((slug) => ({ slug }));
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const stateTitle = formatStateSlugTitle(slug);

    let about = "";
    try {
        const res = await budgetService.getStateProfileBySlug(slug);
        if (res?.data?.success && res.data.data?.about) {
            const raw = String(res.data.data.about).replace(/\s+/g, " ").trim();
            const firstSentence = raw.match(/[^.!?]+[.!?]/)?.[0] || raw.slice(0, 155);
            about = firstSentence.slice(0, 160);
        }
    } catch {
        // Fallback to clean deterministic description
    }

    const title = `${stateTitle} Budget, Revenue & Expenditure Data`;
    const description =
        about ||
        `Explore ${stateTitle} public finance data: approved budgets, actual expenditure, internally generated revenue (IGR), and multi-year fiscal performance on ${SITE_NAME}.`;

    return {
        title,
        description,
        alternates: {
            canonical: `/state-explorer/${slug}/`,
        },
        openGraph: {
            title,
            description,
            url: `/state-explorer/${slug}/`,
            type: "website",
        },
        twitter: {
            card: "summary_large_image",
            title,
            description,
        },
    };
}

export default async function StateSlug({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const stateTitle = formatStateSlugTitle(slug);

    let profile = null;
    try {
        const res = await budgetService.getStateProfileBySlug(slug);
        if (res?.data?.success) {
            profile = res.data.data;
        }
    } catch (error) {
        console.error("Failed to fetch state profile on server:", error);
    }

    const stateJsonLd = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            {
                "@type": "ListItem",
                position: 1,
                name: "Home",
                item: `${SITE_URL}/`,
            },
            {
                "@type": "ListItem",
                position: 2,
                name: "State Explorer",
                item: `${SITE_URL}/state-explorer/`,
            },
            {
                "@type": "ListItem",
                position: 3,
                name: stateTitle,
                item: `${SITE_URL}/state-explorer/${slug}/`,
            },
        ],
    };

    return (
        <Box>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(stateJsonLd) }}
            />
            <StateExpenditurePage slug={slug} profile={profile} />
            <StateExpenditurePageTwo slug={slug} profile={profile} />
        </Box>
    );
}
