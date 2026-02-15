"use client";

import { motion } from "motion/react";
import { Card } from "@/components/ui/card";

interface Feature {
  title: string;
  description: string;
}

interface FeatureCardsProps {
  features: Feature[];
}

export function FeatureCards({ features }: FeatureCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      {features.map((feature, i) => (
        <motion.div
          key={feature.title}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{
            duration: 0.4,
            delay: i * 0.1,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <Card className="h-full hover:border-border-accent transition-colors">
            <h3 className="mb-2 text-lg font-semibold font-[family-name:var(--font-display)] text-text-primary">
              {feature.title}
            </h3>
            <p className="text-sm text-text-muted">{feature.description}</p>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}
