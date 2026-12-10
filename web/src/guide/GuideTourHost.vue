<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';
import GuidedTour from './GuidedTour.vue';
import { guideRole } from './access';
import { stepsForRole, issueSortingSteps, backlogSortingSteps, deploymentSteps } from './tours';
import { introductionRequest, requestedTour } from './tourState';
const auth = useAuthStore();
const tour = ref<InstanceType<typeof GuidedTour>>();
const steps = computed(() => requestedTour.value === 'introduction' ? stepsForRole(auth.user?.role ?? 'viewer') : (requestedTour.value === 'deployment' ? deploymentSteps : requestedTour.value === 'issues' ? issueSortingSteps : backlogSortingSteps).filter(s => !s.roles || s.roles.includes(guideRole(auth.user?.role ?? 'viewer'))));
watch(introductionRequest, async () => { await nextTick(); if (auth.user) tour.value?.start(); });
</script>
<template><guided-tour ref="tour" :scope="requestedTour" :user-id="auth.user?.id" :ready="!!auth.user" :steps="steps" :storage-prefix="requestedTour === 'introduction' ? 'iini.guide-tour.v1' : requestedTour === 'deployment' ? 'iini.deployment-tour.v1' : 'iini.sorting-tour.v1'" /></template>
