import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


def populate_publisher(apps, schema_editor):
    Pet = apps.get_model("pets", "Pet")
    for pet in Pet.objects.select_related("shelter").filter(publisher__isnull=True).iterator():
        pet.publisher_id = pet.shelter.owner_id
        pet.save(update_fields=["publisher"])


class Migration(migrations.Migration):
    dependencies = [
        ("pets", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="pet",
            name="publisher",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="published_pets",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AlterField(
            model_name="pet",
            name="shelter",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="pets",
                to="accounts.shelter",
            ),
        ),
        migrations.RunPython(populate_publisher, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="pet",
            name="publisher",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="published_pets",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
    ]
