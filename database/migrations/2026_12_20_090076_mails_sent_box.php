<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.201 : « Envoyés » : une lettre jetée par celui qui l'a reçue reste visible (et marquée « jetée ») chez celui qui l'a envoyée. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mails', function (Blueprint $t) {
            $t->timestamp('deleted_at')->nullable(); // jetée par celui qui l'a reçue
            $t->timestamp('sender_hidden_at')->nullable(); // effacée de « Envoyés » par celui qui l'a envoyée
            $t->index(['from_user_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::table('mails', function (Blueprint $t) {
            $t->dropIndex(['from_user_id', 'id']);
            $t->dropColumn(['deleted_at', 'sender_hidden_at']);
        });
    }
};
