package io.github.wahabtobibello.adonis4

import com.intellij.lang.javascript.psi.JSArgumentList
import com.intellij.lang.javascript.psi.JSCallExpression
import com.intellij.lang.javascript.psi.JSLiteralExpression
import com.intellij.openapi.util.TextRange
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.patterns.PlatformPatterns
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiManager
import com.intellij.psi.PsiReference
import com.intellij.psi.PsiReferenceBase
import com.intellij.psi.PsiReferenceContributor
import com.intellij.psi.PsiReferenceProvider
import com.intellij.psi.PsiReferenceRegistrar
import com.intellij.util.ProcessingContext
import java.nio.file.Path
import java.nio.file.Paths

class AdonisIocReferenceContributor : PsiReferenceContributor() {
    override fun registerReferenceProviders(registrar: PsiReferenceRegistrar) {
        registrar.registerReferenceProvider(
            PlatformPatterns.psiElement(JSLiteralExpression::class.java),
            object : PsiReferenceProvider() {
                override fun getReferencesByElement(
                    element: PsiElement,
                    context: ProcessingContext,
                ): Array<PsiReference> {
                    val literal = element as? JSLiteralExpression ?: return PsiReference.EMPTY_ARRAY
                    if (!literal.isQuotedLiteral) return PsiReference.EMPTY_ARRAY

                    val specifier = literal.stringValue ?: return PsiReference.EMPTY_ARRAY
                    val argList = literal.parent as? JSArgumentList ?: return PsiReference.EMPTY_ARRAY
                    val call = argList.parent as? JSCallExpression ?: return PsiReference.EMPTY_ARRAY

                    val calleeText = call.methodExpression?.text ?: return PsiReference.EMPTY_ARRAY
                    if (calleeText != "use" && calleeText != "Factory.model") {
                        return PsiReference.EMPTY_ARRAY
                    }

                    val vFile = literal.containingFile?.originalFile?.virtualFile ?: return PsiReference.EMPTY_ARRAY
                    val adonisRoot = AdonisIocResolver.findNearestAdonisRoot(Paths.get(vFile.path))
                        ?: return PsiReference.EMPTY_ARRAY
                    val targetPath = AdonisIocResolver.resolveSpecifier(specifier, adonisRoot)
                        ?: return PsiReference.EMPTY_ARRAY

                    return arrayOf(AdonisIocPsiReference(literal, targetPath))
                }
            },
        )
    }
}

private class AdonisIocPsiReference(
    element: JSLiteralExpression,
    private val targetPath: Path,
) : PsiReferenceBase<JSLiteralExpression>(
    element,
    TextRange(1, maxOf(1, element.textLength - 1)),
    true,
) {
    override fun resolve(): PsiElement? {
        val virtualFile = LocalFileSystem.getInstance().findFileByNioFile(targetPath) ?: return null
        return PsiManager.getInstance(element.project).findFile(virtualFile)
    }
}
