import { describe, expect, it } from 'vitest';
import { companies, getAudit, getCounts, filterCriteria } from '@/lib/procurement';
describe('Company demonstration requirements',()=>{
 it('Sao Việt scores 96 with six passed legal checks and zero blockers',()=>{expect(companies.saoviet.score).toBe(96);expect(companies.saoviet.pillars.reduce((a,b)=>a+b,0)).toBe(96);expect(getAudit('saoviet').passed).toBe(6);expect(getAudit('saoviet').blockers).toEqual([]);});
 it('Đông Đô scores 48 with exactly the three specified blockers',()=>{expect(companies.dongdo.score).toBe(48);expect(companies.dongdo.pillars.reduce((a,b)=>a+b,0)).toBe(48);expect(getAudit('dongdo').blockers).toEqual(['Sai lệch Mã số thuế giữa Đơn dự thầu và ĐKDN','Bảo lãnh dự thầu đã hết hạn','Thiếu chứng chỉ Kỹ sư trưởng (CISSP/CKS)']);expect(getAudit('dongdo').passed).toBe(3);});
 it('eight matrix criteria synchronize with the selected profile',()=>{expect(getCounts('saoviet')).toEqual({total:8,passed:8,supplement:0,failed:0});expect(getCounts('dongdo')).toEqual({total:8,passed:3,supplement:2,failed:3});});
 it('status and Vietnamese search both constrain the matching rows',()=>{expect(filterCriteria('dongdo','Không đạt','bao lanh').map(r=>r.index)).toEqual([2]);expect(filterCriteria('saoviet','Không đạt','')).toEqual([]);});
});
