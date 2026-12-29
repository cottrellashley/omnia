// cost <file.spv> <entry> <binding:type,...>: compiles a compute shader, and prints what the driver tells of it
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <vulkan/vulkan.h>
#define DO(x) do { VkResult r_ = (x); if (r_ != VK_SUCCESS) { fprintf(stderr, "%s: %d\n", #x, r_); exit(1); } } while (0)
int main(int argc, char **argv) {
  VkApplicationInfo app = {VK_STRUCTURE_TYPE_APPLICATION_INFO, .apiVersion = VK_API_VERSION_1_3};
  VkInstance instance; DO(vkCreateInstance(&(VkInstanceCreateInfo){VK_STRUCTURE_TYPE_INSTANCE_CREATE_INFO, .pApplicationInfo = &app}, NULL, &instance));
  uint32_t n = 8; VkPhysicalDevice all[8]; vkEnumeratePhysicalDevices(instance, &n, all);
  if (n == 0) { fprintf(stderr, "no chip\n"); return 1; }
  VkPhysicalDeviceProperties about; vkGetPhysicalDeviceProperties(all[0], &about);
  VkPhysicalDevicePipelineExecutablePropertiesFeaturesKHR exec = {VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_PIPELINE_EXECUTABLE_PROPERTIES_FEATURES_KHR};
  VkPhysicalDeviceVulkan13Features f13 = {VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_3_FEATURES, .pNext = &exec};
  VkPhysicalDeviceVulkan12Features f12 = {VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_2_FEATURES, .pNext = &f13};
  VkPhysicalDeviceVulkan11Features f11 = {VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_1_FEATURES, .pNext = &f12};
  VkPhysicalDeviceFeatures2 f = {VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_FEATURES_2, .pNext = &f11};
  vkGetPhysicalDeviceFeatures2(all[0], &f);
  if (!exec.pipelineExecutableInfo) { fprintf(stderr, "%s tells nothing of its shaders\n", about.deviceName); return 1; }
  float first = 1; VkDeviceQueueCreateInfo queue = {VK_STRUCTURE_TYPE_DEVICE_QUEUE_CREATE_INFO, .queueCount = 1, .pQueuePriorities = &first};
  const char *more[] = {VK_KHR_PIPELINE_EXECUTABLE_PROPERTIES_EXTENSION_NAME};
  VkDevice device; DO(vkCreateDevice(all[0], &(VkDeviceCreateInfo){VK_STRUCTURE_TYPE_DEVICE_CREATE_INFO, .pNext = &f, .queueCreateInfoCount = 1, .pQueueCreateInfos = &queue, .enabledExtensionCount = 1, .ppEnabledExtensionNames = more}, NULL, &device));
  PFN_vkGetPipelineExecutablePropertiesKHR properties = (void *)vkGetDeviceProcAddr(device, "vkGetPipelineExecutablePropertiesKHR");
  PFN_vkGetPipelineExecutableStatisticsKHR statistics = (void *)vkGetDeviceProcAddr(device, "vkGetPipelineExecutableStatisticsKHR");
  fprintf(stderr, "%s\n", about.deviceName);
  for (int at = 1; at + 2 < argc; at += 3) {
    FILE *file = fopen(argv[at], "rb"); fseek(file, 0, SEEK_END); long size = ftell(file); rewind(file); uint32_t *code = malloc(size); if (fread(code, 1, size, file) != (size_t)size) return 1; fclose(file);
    VkShaderModule module; DO(vkCreateShaderModule(device, &(VkShaderModuleCreateInfo){VK_STRUCTURE_TYPE_SHADER_MODULE_CREATE_INFO, .codeSize = size, .pCode = code}, NULL, &module));
    VkDescriptorSetLayoutBinding bound[32]; uint32_t many = 0;
    char *list = strdup(argv[at + 2]);
    for (char *part = strtok(list, ","); part; part = strtok(NULL, ",")) { unsigned binding, type; if (sscanf(part, "%u:%u", &binding, &type) == 2) bound[many++] = (VkDescriptorSetLayoutBinding){binding, type, 1, VK_SHADER_STAGE_COMPUTE_BIT, NULL}; }
    VkDescriptorSetLayout set; DO(vkCreateDescriptorSetLayout(device, &(VkDescriptorSetLayoutCreateInfo){VK_STRUCTURE_TYPE_DESCRIPTOR_SET_LAYOUT_CREATE_INFO, .bindingCount = many, .pBindings = bound}, NULL, &set));
    VkPushConstantRange push = {VK_SHADER_STAGE_COMPUTE_BIT, 0, 64};
    VkPipelineLayout layout; DO(vkCreatePipelineLayout(device, &(VkPipelineLayoutCreateInfo){VK_STRUCTURE_TYPE_PIPELINE_LAYOUT_CREATE_INFO, .setLayoutCount = 1, .pSetLayouts = &set, .pushConstantRangeCount = 1, .pPushConstantRanges = &push}, NULL, &layout));
    VkComputePipelineCreateInfo asked = {VK_STRUCTURE_TYPE_COMPUTE_PIPELINE_CREATE_INFO, .flags = VK_PIPELINE_CREATE_CAPTURE_STATISTICS_BIT_KHR, .stage = {VK_STRUCTURE_TYPE_PIPELINE_SHADER_STAGE_CREATE_INFO, .stage = VK_SHADER_STAGE_COMPUTE_BIT, .module = module, .pName = argv[at + 1]}, .layout = layout};
    VkPipeline pipeline; DO(vkCreateComputePipelines(device, VK_NULL_HANDLE, 1, &asked, NULL, &pipeline));
    uint32_t parts = 4; VkPipelineExecutablePropertiesKHR part[4]; for (int i = 0; i < 4; i++) part[i] = (VkPipelineExecutablePropertiesKHR){VK_STRUCTURE_TYPE_PIPELINE_EXECUTABLE_PROPERTIES_KHR};
    DO(properties(device, &(VkPipelineInfoKHR){VK_STRUCTURE_TYPE_PIPELINE_INFO_KHR, .pipeline = pipeline}, &parts, part));
    printf("%s", argv[at]);
    for (uint32_t i = 0; i < parts; i++) {
      uint32_t told = 64; VkPipelineExecutableStatisticKHR s[64]; for (int j = 0; j < 64; j++) s[j] = (VkPipelineExecutableStatisticKHR){VK_STRUCTURE_TYPE_PIPELINE_EXECUTABLE_STATISTIC_KHR};
      statistics(device, &(VkPipelineExecutableInfoKHR){VK_STRUCTURE_TYPE_PIPELINE_EXECUTABLE_INFO_KHR, .pipeline = pipeline, .executableIndex = i}, &told, s);
      for (uint32_t j = 0; j < told; j++) printf("|%s=%llu", s[j].name, s[j].format == VK_PIPELINE_EXECUTABLE_STATISTIC_FORMAT_FLOAT64_KHR ? (unsigned long long)s[j].value.f64 : (unsigned long long)s[j].value.u64);
    }
    printf("\n"); fflush(stdout);
  }
  return 0;
}
