from django.contrib import admin
from django.urls import include, path
from django.views.generic import RedirectView
from django.views.generic import TemplateView
from django.conf import settings
from django.conf.urls.static import static

from api.account_deletion_views import AccountDeletionAPIView, PublicAccountDeletionAPIView

urlpatterns = [
    path('', RedirectView.as_view(url='/api/', permanent=False)),
    path('account-deletion/', TemplateView.as_view(template_name='account_deletion.html'), name='account-deletion-page'),
    path('api/auth/account/', AccountDeletionAPIView.as_view(), name='account-deletion'),
    path('api/auth/account-deletion/', PublicAccountDeletionAPIView.as_view(), name='public-account-deletion'),
    path('admin/', admin.site.urls),
    path('api/', include('api.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
