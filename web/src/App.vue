<script setup lang="ts">
import { NConfigProvider, NLayout, NLayoutHeader, NLayoutContent } from 'naive-ui';
</script>

<template>
  <n-config-provider>
    <n-layout class="app">
      <n-layout-header bordered class="header">IINI City</n-layout-header>
      <n-layout-content content-style="padding: 24px">
        <router-view />
      </n-layout-content>
    </n-layout>
  </n-config-provider>
</template>

<style>
body {
  margin: 0;
}
.app {
  min-height: 100vh;
}
.header {
  padding: 12px 24px;
  font-size: 18px;
  font-weight: 600;
}
</style>
