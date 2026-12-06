import React from 'react';
import { defineExtension, type GroveExtensionModule } from '@grove/sdk';
import { ImageStudioView } from './image-studio/ImageStudioView';
import { imageStudioTools } from './image-studio/agent/imageStudio';

const ext: GroveExtensionModule & Record<string, unknown> = {
  id: 'image-studio',
  DashboardView: () => <ImageStudioView />,
  windows: {
    'image-studio': () => <ImageStudioView />,
  },
  tools: imageStudioTools,
};

export default defineExtension(ext);
