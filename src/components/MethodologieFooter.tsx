export default function MethodologieFooter() {
  return (
    <div className="mt-8 pt-4 border-t border-[#E4E8EF]">
      <div className="text-[10px] text-[#6B7A99] leading-relaxed">
        <span className="font-semibold text-[#3D4F6B]">Méthodologie basée sur :</span>{' '}
        <a href="https://www.iso.org/fr/standard/27001" target="_blank" rel="noopener noreferrer"
          className="text-[#0057D9] hover:underline">ISO 27001:2022</a>
        {' · '}
        <a href="https://www.nist.gov/cyberframework" target="_blank" rel="noopener noreferrer"
          className="text-[#0057D9] hover:underline">NIST CSF v2.0</a>
        {' · '}
        <a href="https://www.legisquebec.gouv.qc.ca/fr/document/lc/P-39.1" target="_blank" rel="noopener noreferrer"
          className="text-[#0057D9] hover:underline">Loi 25 (L.R.Q., c. P-39.1)</a>
        {' · '}
        <a href="https://www.pmi.org/pmbok-guide-standards" target="_blank" rel="noopener noreferrer"
          className="text-[#0057D9] hover:underline">PMI PMBOK</a>
        {' · '}
        Information à titre informatif — non un avis juridique · Sources au 1er avril 2026
      </div>
    </div>
  )
}
