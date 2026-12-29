// Stands in for the chip of an M1 laptop, so that Mesa's open driver compiles for it here. Nothing is ever drawn.
#define _GNU_SOURCE
#include <dlfcn.h>
#include <fcntl.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <sys/sysmacros.h>
#include <unistd.h>
#include <xf86drm.h>
#include "asahi_drm.h"
#define NODE "/dev/dri/renderD128"
static int ours[64]; static int many = 0;
static int is_ours(int fd) { for (int i = 0; i < many; i++) if (ours[i] == fd) return 1; return 0; }
static char *nodes[DRM_NODE_MAX]; static char node[] = NODE; static char fits[] = "apple,agx-g13g"; static char *fit[] = {fits, NULL};
static drmPlatformBusInfo bus; static drmPlatformDeviceInfo about = {fit};
static drmDevice one;
static drmDevicePtr make(void) {
  nodes[DRM_NODE_RENDER] = node; strcpy(bus.fullname, "/soc/gpu");
  one.nodes = nodes; one.available_nodes = 1 << DRM_NODE_RENDER; one.bustype = DRM_BUS_PLATFORM; one.businfo.platform = &bus; one.deviceinfo.platform = &about; return &one; }
int drmGetDevices2(uint32_t flags, drmDevicePtr devices[], int most) { if (devices && most > 0) devices[0] = make(); return 1; }
int drmGetDevices(drmDevicePtr devices[], int most) { return drmGetDevices2(0, devices, most); }
int drmGetDevice2(int fd, uint32_t flags, drmDevicePtr *device) { *device = make(); return 0; }
int drmGetDeviceFromDevId(dev_t id, uint32_t flags, drmDevicePtr *device) { *device = make(); return 0; }
void drmFreeDevice(drmDevicePtr *device) { *device = NULL; }
void drmFreeDevices(drmDevicePtr devices[], int many) { for (int i = 0; i < many; i++) devices[i] = NULL; }
static drmVersion version = {1, 0, 0, 5, "asahi", 1, "0", 1, "0"};
drmVersionPtr drmGetVersion(int fd) { return &version; }
void drmFreeVersion(drmVersionPtr v) {}
int drmGetCap(int fd, uint64_t cap, uint64_t *value) { *value = 1; return 0; }
int drmSyncobjCreate(int fd, uint32_t flags, uint32_t *handle) { static uint32_t next = 1; *handle = next++; return 0; }
int drmSyncobjDestroy(int fd, uint32_t handle) { return 0; }
int drmSyncobjWait(int fd, uint32_t *handles, unsigned n, int64_t t, unsigned f, uint32_t *first) { if (first) *first = 0; return 0; }
int drmSyncobjTimelineWait(int fd, uint32_t *handles, uint64_t *points, unsigned n, int64_t t, unsigned f, uint32_t *first) { if (first) *first = 0; return 0; }
int drmSyncobjReset(int fd, const uint32_t *handles, uint32_t n) { return 0; }
int drmSyncobjSignal(int fd, const uint32_t *handles, uint32_t n) { return 0; }
int drmSyncobjTimelineSignal(int fd, const uint32_t *handles, uint64_t *points, uint32_t n) { return 0; }
int drmSyncobjQuery2(int fd, uint32_t *handles, uint64_t *points, uint32_t n, uint32_t f) { for (uint32_t i = 0; i < n; i++) points[i] = 0; return 0; }
static const struct drm_asahi_params_global params = {
  .features = 1, .gpu_generation = 13, .gpu_variant = 'G', .gpu_revision = 0x11, .chip_id = 0x8103, .num_dies = 1, .num_clusters_total = 1,
  .num_cores_per_cluster = 8, .max_frequency_khz = 1278000, .core_masks = {0xff}, .vm_start = 0x4000, .vm_end = 1ull << 39, .vm_kernel_min_size = 0x20000000,
  .max_commands_per_submission = 64, .max_attachments = 16, .command_timestamp_frequency_hz = 24000000 };
int drmIoctl(int fd, unsigned long request, void *arg) {
  static uint32_t next = 1;
  switch (_IOC_NR(request) - DRM_COMMAND_BASE) {
    case DRM_ASAHI_GET_PARAMS: { struct drm_asahi_get_params *g = arg; size_t n = g->size < sizeof(params) ? g->size : sizeof(params); memcpy((void *)(uintptr_t)g->pointer, &params, n); g->size = n; return 0; }
    case DRM_ASAHI_GEM_CREATE: ((struct drm_asahi_gem_create *)arg)->handle = next++; return 0;
    case DRM_ASAHI_GEM_MMAP_OFFSET: ((struct drm_asahi_gem_mmap_offset *)arg)->offset = 0x10000; return 0;
    case DRM_ASAHI_VM_CREATE: ((struct drm_asahi_vm_create *)arg)->vm_id = 1; return 0;
    case DRM_ASAHI_QUEUE_CREATE: ((struct drm_asahi_queue_create *)arg)->queue_id = 1; return 0;
    default: return 0;
  }
}
static int open_it(const char *path, int flags, mode_t mode) {
  static int (*real)(const char *, int, ...) = NULL; if (!real) real = dlsym(RTLD_NEXT, "open64");
  if (strcmp(path, NODE) == 0) { int fd = real("/dev/zero", O_RDWR); ours[many++] = fd; return fd; }
  return real(path, flags, mode); }
int open64(const char *path, int flags, ...) { mode_t mode = 0; va_list more; va_start(more, flags); if (flags & O_CREAT) mode = va_arg(more, mode_t); va_end(more); return open_it(path, flags, mode); }
int open(const char *path, int flags, ...) { mode_t mode = 0; va_list more; va_start(more, flags); if (flags & O_CREAT) mode = va_arg(more, mode_t); va_end(more); return open_it(path, flags, mode); }
int stat64(const char *path, struct stat64 *st) {
  if (strcmp(path, NODE) == 0) { memset(st, 0, sizeof *st); st->st_mode = S_IFCHR | 0666; st->st_rdev = makedev(226, 128); return 0; }
  static int (*real)(const char *, struct stat64 *) = NULL; if (!real) real = dlsym(RTLD_NEXT, "stat64"); return real(path, st); }
void *mmap64(void *at, size_t size, int prot, int flags, int fd, off64_t offset) {
  static void *(*real)(void *, size_t, int, int, int, off64_t) = NULL; if (!real) real = dlsym(RTLD_NEXT, "mmap64");
  if (fd >= 0 && is_ours(fd)) return real(at, size, prot, (flags & ~(MAP_SHARED | MAP_PRIVATE)) | MAP_PRIVATE | MAP_ANONYMOUS | MAP_NORESERVE, -1, 0);
  return real(at, size, prot, flags, fd, offset); }
